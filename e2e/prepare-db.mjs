// Creates the e2e database on the same server if it doesn't exist yet (works for an existing Docker volume and in CI).
import pg from "pg";

const target = new URL(process.env.DATABASE_URL);
const dbName = target.pathname.slice(1);
if (!dbName.endsWith("_e2e")) throw new Error(`Refusing to prepare a non-e2e database: ${dbName}`);
const admin = new URL(target);
admin.pathname = "/postgres";
const client = new pg.Client({ connectionString: admin.toString() });
await client.connect();
try {
  await client.query(`CREATE DATABASE "${dbName}"`);
  console.log(`[e2e] created database ${dbName}`);
} catch (err) {
  if (err.code !== "42P04") throw err; // 42P04 = already exists
} finally {
  await client.end();
}
