import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import type { ApiErrorBody } from "@meetspace/shared";
import { AppError, bookingConflict } from "../lib/errors";

export function errorHandler(err: unknown, _req: Request, res: Response<ApiErrorBody>, _next: NextFunction) {
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: details[0]?.message ?? "Invalid request.", details } });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  const pgCode = (err as { code?: string }).code;
  if (pgCode === "23P01") {
    const e = bookingConflict();
    res.status(e.status).json({ error: { code: e.code, message: e.message } });
    return;
  }
  if (pgCode === "23505") {
    res.status(409).json({ error: { code: "ALREADY_EXISTS", message: "That already exists." } });
    return;
  }
  const status = (err as { status?: number; type?: string }).status;
  if (status === 400 || status === 413) {
    // Malformed or oversized JSON body from express.json().
    res.status(status).json({ error: { code: "BAD_REQUEST", message: status === 413 ? "Request body too large." : "Malformed JSON." } });
    return;
  }
  // Never leak internals (stack, SQL) to clients; log only the message, not request bodies with personal data.
  console.error("Unhandled error:", (err as Error)?.message ?? err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
}

/** Mutating requests with a body must be JSON: blocks HTML-form CSRF, which can't send application/json cross-site. */
export function requireJson(req: Request, _res: Response, next: NextFunction) {
  const mutating = ["POST", "PUT", "PATCH"].includes(req.method);
  // Empty bodies (e.g. logout) are fine; anything with content must be JSON.
  const hasBody = req.headers["transfer-encoding"] !== undefined || Number(req.headers["content-length"] ?? 0) > 0;
  if (mutating && hasBody && !req.is("application/json")) {
    throw new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Send requests as application/json.");
  }
  next();
}
