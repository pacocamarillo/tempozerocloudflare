import { cache } from "react";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getCloudflareEnvSync, runningOnWorkers } from "@/lib/cloudflare";
import * as schema from "./schema";

type Database = ReturnType<typeof drizzle<typeof schema>>;

let database: Database | null = null;

function resolveDatabaseUrl(): string {
  const hyperdrive = getCloudflareEnvSync()?.HYPERDRIVE?.connectionString?.trim();
  if (hyperdrive) return hyperdrive;
  return process.env.DATABASE_URL?.trim() ?? "";
}

function createDatabase(url: string): Database {
  const workers = runningOnWorkers();
  const hyperdrive = Boolean(getCloudflareEnvSync()?.HYPERDRIVE?.connectionString?.trim());
  const client = postgres(url, {
    max: 1,
    prepare: workers && !hyperdrive ? false : undefined,
    idle_timeout: workers ? 5 : undefined,
    connect_timeout: 15,
    fetch_types: workers ? false : undefined,
  });
  return drizzle(client, { schema });
}

const getDbForRequest = cache(() => {
  const url = resolveDatabaseUrl();
  if (!url) {
    throw new Error("DATABASE_URL no está configurada");
  }
  return createDatabase(url);
});

export function getDb(): Database {
  const url = resolveDatabaseUrl();
  if (!url) {
    throw new Error("DATABASE_URL no está configurada");
  }
  if (runningOnWorkers() || getCloudflareEnvSync()?.HYPERDRIVE) {
    return getDbForRequest();
  }
  if (!database) {
    database = createDatabase(url);
  }
  return database;
}

export function hasDatabase(): boolean {
  return Boolean(resolveDatabaseUrl());
}
