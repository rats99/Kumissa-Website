import { rmSync } from "node:fs";
import { url } from "./db";

// Development helper: deletes the local SQLite file. Refuses to touch remote databases.
if (!url.startsWith("file:")) {
  console.error("db:reset only works with a local file database.");
  process.exit(1);
}
const file = url.slice(5);
for (const suffix of ["", "-wal", "-shm"]) rmSync(file + suffix, { force: true });
console.log("✓ Removed", file);
