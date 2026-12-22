export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new AppError(404, "NOT_FOUND", `${what} not found.`);
export const forbidden = (msg = "You don't have permission to do that.") => new AppError(403, "FORBIDDEN", msg);
export const badRequest = (msg: string, details?: unknown) => new AppError(400, "BAD_REQUEST", msg, details);
export const bookingConflict = (details?: unknown) =>
  new AppError(409, "BOOKING_CONFLICT", "This room is already booked for part of that time.", details);
