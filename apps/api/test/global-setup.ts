import { createPool } from "../src/db/pool";
import { migrate } from "../src/db/migrate";

/** Rebuilds the test database schema once per run. Refuses to touch any database not named *_test. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://meetspace:meetspace@localhost:5434/meetspace_test";
  if (!new URL(url).pathname.endsWith("_test")) throw new Error(`Refusing to reset non-test database: ${url}`);
  const db = createPool(url);
  try {
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrate(db);
  } finally {
    await db.end();
  }
}
