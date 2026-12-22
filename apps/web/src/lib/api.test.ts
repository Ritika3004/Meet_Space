import { describe, expect, it } from "vitest";
import { api, ApiError } from "./api";
import { http, HttpResponse, server } from "../test/server";

describe("api client", () => {
  it("turns error bodies into ApiError with field errors", async () => {
    server.use(
      http.post("*/api/bookings", () =>
        HttpResponse.json({ error: { code: "VALIDATION_ERROR", message: "Add a title.", details: [{ path: "title", message: "Add a title." }] } }, { status: 400 }),
      ),
    );
    const err = (await api.post("/bookings", {}).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
    expect(err.fieldErrors()).toEqual({ title: "Add a title." });
  });

  it("reports network failures in plain language", async () => {
    server.use(http.get("*/api/rooms", () => HttpResponse.error()));
    await expect(api.get("/rooms")).rejects.toMatchObject({ code: "NETWORK", message: expect.stringMatching(/can't reach the server/i) });
  });

  it("returns undefined for 204 responses", async () => {
    await expect(api.post("/auth/logout")).resolves.toBeUndefined();
  });
});
