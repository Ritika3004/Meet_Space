import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../../lib/api";

/** Puts server field errors on the matching inputs. Returns a message for anything that isn't field-specific. */
export function applyServerErrors<T extends FieldValues>(err: unknown, fields: readonly Path<T>[], setError: UseFormSetError<T>): string | null {
  if (!(err instanceof ApiError)) return "Something went wrong. Please try again.";
  const byField = err.fieldErrors();
  let placed = false;
  for (const f of fields) {
    if (byField[f]) {
      setError(f, { message: byField[f] }, { shouldFocus: !placed });
      placed = true;
    }
  }
  return placed ? null : err.message;
}
