import { z } from "zod";
import { timeZoneSchema } from "@meetspace/shared";

const DEV_SECRET = "dev-only-secret-change-me-dev-only-secret-change-me";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().default(4000),
    DATABASE_URL: z.string().min(1, { error: "DATABASE_URL is required (see apps/api/.env.example)." }),
    JWT_SECRET: z.string().optional(),
    CORS_ORIGIN: z.string().default("http://localhost:5173"),
    OFFICE_TIME_ZONE: timeZoneSchema.default("Asia/Kolkata"),
  })
  .transform((env, ctx) => {
    const secret = env.JWT_SECRET || (env.NODE_ENV === "production" ? "" : DEV_SECRET);
    if (secret.length < 32) {
      ctx.addIssue({ code: "custom", message: "JWT_SECRET must be set to at least 32 characters in production.", path: ["JWT_SECRET"] });
    }
    return { ...env, JWT_SECRET: secret, isProd: env.NODE_ENV === "production" };
  });

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid configuration:\n${msg}`);
  }
  return parsed.data;
}
