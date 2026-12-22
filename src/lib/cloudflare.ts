import { getCloudflareContext } from "@opennextjs/cloudflare";

export function runningOnWorkers(): boolean {
  return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
}

export async function getCloudflareEnv(): Promise<CloudflareEnv | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return env;
  } catch {
    return getCloudflareEnvSync();
  }
}

export function getCloudflareEnvSync(): CloudflareEnv | null {
  try {
    return getCloudflareContext().env;
  } catch {
    return null;
  }
}
