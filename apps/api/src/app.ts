import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import type { Config } from "./config";
import type { Db } from "./db/pool";
import { errorHandler, requireJson } from "./middleware/errors";
import { requireAdmin, requireAuth } from "./middleware/auth";
import { authRouter } from "./routes/auth";
import { roomsRouter } from "./routes/rooms";
import { bookingsRouter } from "./routes/bookings";
import { statsRouter } from "./routes/stats";

export function createApp(db: Db, config: Config) {
  const app = express();
  app.set("trust proxy", 1); // behind one proxy in production (Render), so rate limits see the real client IP
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGIN.split(",").map((s) => s.trim()), credentials: true }));
  app.use(express.json({ limit: "20kb" }));
  app.use(cookieParser());
  app.use(requireJson);

  app.get("/api/health", async (_req, res) => {
    await db.query("SELECT 1");
    res.json({ ok: true });
  });

  const auth = requireAuth(db, config.JWT_SECRET);
  app.use("/api/auth", authRouter(db, config));
  app.use("/api/rooms", auth, roomsRouter(db));
  app.use("/api/bookings", auth, bookingsRouter(db));
  app.use("/api/stats", auth, requireAdmin, statsRouter(db, config));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "No such endpoint." } });
  });
  app.use(errorHandler);
  return app;
}
