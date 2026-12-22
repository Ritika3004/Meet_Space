import { loadConfig } from "../config";
import { createPool } from "./pool";
import { migrate } from "./migrate";

const db = createPool(loadConfig().DATABASE_URL);
try {
  const applied = await migrate(db, console.log);
  console.log(applied.length ? `Done (${applied.length} applied).` : "Already up to date.");
} finally {
  await db.end();
}
