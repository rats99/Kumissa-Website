import "server-only";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

/**
 * Database access. Locally this is a SQLite file; in production point
 * DATABASE_URL at a hosted libSQL/Turso database — no code changes needed.
 */
const url = process.env.DATABASE_URL ?? "file:./data/kumissa.db";

function makeClient(): Client {
  if (url.startsWith("file:")) {
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  }
  return createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
}

// Reuse one client across hot reloads in development.
const globalForDb = globalThis as unknown as { __kumissaDb?: Client };
const client = globalForDb.__kumissaDb ?? makeClient();
if (process.env.NODE_ENV !== "production") globalForDb.__kumissaDb = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
