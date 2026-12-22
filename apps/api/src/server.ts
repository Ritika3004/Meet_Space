import { loadConfig } from "./config";
import { createPool } from "./db/pool";
import { migrate } from "./db/migrate";
import { createApp } from "./app";

const config = loadConfig();
const db = createPool(config.DATABASE_URL);
await migrate(db, (m) => console.log(`[db] ${m}`));

const server = createApp(db, config).listen(config.PORT, () => {
  console.log(`MeetSpace API listening on http://localhost:${config.PORT}`);
});

const shutdown = () => server.close(() => void db.end().then(() => process.exit(0)));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
