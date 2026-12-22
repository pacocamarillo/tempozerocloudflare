---
name: backlog-fix
description: Work open product-board items, implement fixes in this repo, and ship them as one pull request per backlog run (all eligible open issues together), not one PR per issue. Use when the user asks to fix the backlog, clear board items, or run /backlog-fix.
---

# Backlog Fix

Work the open issues on `rodrigopablo77/tempozero`, implement the fixes in this repository, and ship **all eligible issues together in a single pull request per backlog run**.

## Issues (source of truth)

- URL: https://github.com/rodrigopablo77/tempozero/issues
- Owner: `rodrigopablo77`
- Repository: `tempozero`

**Do not use GitHub Projects / product boards.** Ignore project boards (including `pacocamarillo/projects/4`). Eligibility and run state come only from repository issues and labels.

Track run state with labels on that repo:

| Label | Meaning |
| --- | --- |
| `in progress` | Selected in a run; do not pick it up again |
| `in review` | Included in the open backlog PR; do not pick it up again |

Create either label if it is missing. When adding or removing one, send the issue's full label set so existing labels (for example `bug`) stay in place. Do not close issues in the run; `Closes #<number>` on the PR closes them at merge.

## Hard rules

1. **One PR per backlog run.** Never open one PR per issue. Every eligible issue handled in this run goes into the same branch and the same PR.
2. **Never hardcode a PAT** anywhere (files, commits, PR bodies, logs, chat output). Only reference it as `GITHUB_PERSONAL_ACCESS_TOKEN` / `${env:GITHUB_PERSONAL_ACCESS_TOKEN}`.
3. **Prefer the MCP issue and pull request tools** over `gh`, raw GraphQL or the browser for all issue reads and writes.
4. **Do not touch issues** that already have `in progress` or `in review`, or that an open pull request already references.
5. **Do not commit to the default branch directly.** Work on a dedicated branch and open a PR.
6. Do not merge the PR; leave it for review.
7. **Never reintroduce project-board workflow** (`projects_list`, `projects_write`, board Status fields, or `X-MCP-Toolsets: default,projects` for this skill).

## Prerequisites

### Authentication

The GitHub MCP server authenticates with a Personal Access Token read from the environment variable `GITHUB_PERSONAL_ACCESS_TOKEN`.

- The PAT must be able to read and write issues, pull requests, and contents on `rodrigopablo77/tempozero` (classic scope `repo`, or fine-grained Issues, Pull requests, and Contents).
- Set it in the environment that launches Cursor (e.g. user environment variable on Windows). Restart Cursor after changing it.
- If the variable is missing or the MCP calls return 401/403, stop and tell the user what is missing. Do not ask the user to paste the token in chat.

### MCP configuration

`.cursor/mcp.json` must define a GitHub MCP server with the default toolset (issues and pull requests) only:

```json
{
  "mcpServers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "headers": {
        "Authorization": "Bearer ${env:GITHUB_PERSONAL_ACCESS_TOKEN}",
        "X-MCP-Toolsets": "default"
      }
    }
  }
}
```

- `X-MCP-Toolsets` must be `default` (not `default,projects`).
- `Authorization` must use the `${env:GITHUB_PERSONAL_ACCESS_TOKEN}` interpolation, never a literal token.
- If the file is missing or incorrect, fix it (without a literal token) and ask the user to reload MCP servers.

### Tool discovery

Before calling any MCP tool, inspect its schema with `GetDynamicTools` for the namespace and then call it with `CallDynamicTool`. Tools used by this skill:

- `list_issues`, `issue_read`, `issue_write`, `add_issue_comment`
- `list_pull_requests` or `search_pull_requests` (open PRs that already reference an issue)
- `create_branch`, `create_pull_request`, `update_pull_request`

If those tools are unavailable, fall back to `gh issue` and `gh pr` against `rodrigopablo77/tempozero` using the same env PAT, then report the limitation in the final report.

## Workflow

### 1. Load the issues

1. Call `list_issues` for owner `rodrigopablo77`, repo `tempozero`, state `OPEN`. Paginate until there is no next page; keep the query identical across pages.
2. Call `list_pull_requests` (or `search_pull_requests`) for open PRs in the same repo. Record which issue numbers their titles or bodies reference (`#<number>`, `Closes`, `Fixes`, `Resolves`).
3. Use the numbers, titles, and labels returned by the API; never invent ids.

### 2. Select eligible issues

An issue is **eligible** only if all are true:

- Its state is `open` and it is an Issue, not a pull request.
- It belongs to `rodrigopablo77/tempozero`.
- It has neither `in progress` nor `in review`.
- No open pull request already references it.
- It is not labeled `wontfix`, `duplicate`, or `invalid`.

**Skip** closed issues, pull requests, issues already `in progress` or `in review`, and issues already covered by an open PR. List the skipped ones in the final report with the reason.

Ordering: ascending issue number (oldest first). If the user named specific issues or a limit, honour that and ignore the rest.

Read every eligible issue fully with `issue_read` (body, labels, comments). If an issue is ambiguous, blocked, or needs a product decision, do **not** guess: leave its labels unchanged, comment with the open question via `add_issue_comment`, and list it as Remaining.

If nothing is eligible, stop and report that with the Status format below (no branch, no PR).

### 3. Prepare the branch

1. Make sure the working tree is clean enough to work (do not discard user changes; stash or ask if unrelated changes exist).
2. Branch from the up-to-date default branch: `backlog-fix/<YYYY-MM-DD>` (append `-2`, `-3`, ... if it already exists).
3. Do not commit unrelated files such as local secrets or editor settings.

### 4. Mark issues in progress

For every selected issue, before touching code, add the `in progress` label with `issue_write` (full label set). Re-read one issue afterwards to confirm the label is present. If an update fails, report it and continue only if the failure is not systematic.

### 5. Implement

For each selected issue, in order:

1. Locate the relevant code and tests; follow the repository conventions and any project rules (for Java: the user rules in this workspace).
2. Implement the smallest change that satisfies the issue's acceptance criteria.
3. Add or update tests when the repo has a test setup for that area.
4. Run the relevant build/test/lint commands; fix what you broke. Do not mask failures.
5. Commit with a message referencing the issue, e.g. `Fix: <summary> (#<number>)`. One commit per issue is preferred so the PR history stays reviewable.

If an issue turns out not to be fixable in this run, revert its partial changes, remove `in progress`, comment the reason on the issue, and move on.

### 6. Open one pull request

1. Push the branch.
2. Check for a pull request template (`pull_request_template.md` or `.github/PULL_REQUEST_TEMPLATE/`) and use it to structure the body.
3. Create exactly **one** PR (`create_pull_request`) against `rodrigopablo77/tempozero` that:
   - Title: `Backlog fix: <short summary>` (or `Backlog fix: <N> items` when many).
   - Body: a list of the fixed issues, each with `Closes #<number>`, a one-line description of the change, and the test evidence.
   - Is ready for review (not draft) unless checks fail or the user asks for a draft.
4. If an open PR from this skill already exists for the same branch, update it instead of creating another.

### 7. Mark issues in review

After the PR exists, remove `in progress` and add `in review` on every issue included in the PR. Issues that were skipped, blocked, or reverted keep their previous labels. Do not close them; that happens when the PR is merged.

### 8. Verify

- Re-list the open issues and confirm each fixed issue has `in review` and no longer has `in progress`.
- Confirm the PR lists all fixed issues and that no PAT or secret appears in the diff (`git diff` review).

## Report format

End the run with exactly this structure:

```
Batch: <issue numbers and titles handled in this run, or "none">
Status: <overall outcome: Completed | Partial | Blocked | Nothing eligible> - <one-line reason>
PR: <PR URL, or "none">
Done: <issues labeled in review, each with a one-line summary of the fix>
Remaining: <skipped / blocked / reverted issues with reason, or "none">
```

Guidelines for the report:

- `Batch` lists only issues that were actually started (labeled `in progress`).
- `Done` lists only issues that are in the PR and now labeled `in review`.
- `Remaining` includes eligible issues not handled, skipped issues (`in progress`, `in review`, closed, already in an open PR), and anything that needs user input.
- Mention any tool limitation (for example, issue tools unavailable or missing PAT) under `Status`.
- Keep it short; no secrets, no tool output dumps.

## Failure handling

| Situation | Action |
| --- | --- |
| `GITHUB_PERSONAL_ACCESS_TOKEN` missing / 401 / 403 | Stop; report `Blocked` and what is needed. Never request the token in chat. |
| Issue or PR tools not listed | Check `.cursor/mcp.json` toolsets (`default`), ask the user to reload MCP, else fall back to `gh issue` / `gh pr`. |
| Label update fails | Re-read the issue; retry once with the full label set. If it still fails, report it and do not guess label names. |
| Tests fail and cannot be fixed | Revert that issue, remove `in progress`, comment on the issue, list under Remaining. |
| Branch / PR already exists | Reuse the branch and update the existing PR; never create a second PR for the same run. |
| No eligible issues | Report `Nothing eligible`; make no changes. |
