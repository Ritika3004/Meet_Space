import { describe, expect, it, vi } from "vitest";
import { timeZoneOptions } from "./timezones";

describe("timeZoneOptions", () => {
  it("always contains the user's saved zone, even when the browser lists it under an older name", () => {
    // Chrome lists India as "Asia/Calcutta"; the API stores the current name "Asia/Kolkata".
    vi.spyOn(Intl, "supportedValuesOf").mockReturnValueOnce(["Asia/Calcutta", "Europe/London"]);
    const values = timeZoneOptions("Asia/Kolkata").map((o) => o.value);
    expect(values).toContain("Asia/Kolkata");
    expect(values).toContain("Asia/Calcutta");
    expect(new Set(values).size).toBe(values.length);
  });
});
