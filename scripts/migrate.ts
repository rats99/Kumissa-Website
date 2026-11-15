import { migrate } from "drizzle-orm/libsql/migrator";
import { client, db, url } from "./db";

async function main() {
  if (url.startsWith("file:")) await client.execute("PRAGMA journal_mode = WAL");
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("✓ Database migrated:", url.startsWith("file:") ? url : "(remote)");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
