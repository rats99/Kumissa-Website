import "dotenv/config";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "../src/db/schema";

export const url = process.env.DATABASE_URL ?? "file:./data/kumissa.db";
if (url.startsWith("file:")) mkdirSync(dirname(url.slice(5)), { recursive: true });
export const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
export const db = drizzle(client, { schema });
export { schema };
