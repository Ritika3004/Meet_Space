import { describe, expect, it } from "vitest";
import request from "supertest";
import { setupTestApp } from "./helpers";

const { app, signUp } = setupTestApp();

describe("auth", () => {
  it("registers an employee and sets an httpOnly, SameSite session cookie", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Priya", email: "Priya@Example.com", password: "Passw0rd!", timeZone: "Asia/Kolkata", role: "admin" })
      .expect(201);
    expect(res.body).toMatchObject({ name: "Priya", email: "priya@example.com", role: "employee", timeZone: "Asia/Kolkata" });
    expect(res.body).not.toHaveProperty("password_hash");
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toMatch(/ms_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it("rejects a duplicate email", async () => {
    const { user } = await signUp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Copy", email: user.email, password: "Passw0rd!", timeZone: "UTC" })
      .expect(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it.each([
    ["short password", { password: "short" }, "password"],
    ["bad email", { email: "not-an-email" }, "email"],
    ["unknown time zone", { timeZone: "Mars/Olympus" }, "timeZone"],
  ])("validates input: %s", async (_name, patch, field) => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test", email: "t@test.dev", password: "Passw0rd!", timeZone: "UTC", ...patch })
      .expect(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details[0].path).toBe(field);
  });

  it("logs in, reads /me and logs out", async () => {
    const { user, password } = await signUp();
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: user.email, password }).expect(200);
    expect((await agent.get("/api/auth/me").expect(200)).body.id).toBe(user.id);
    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });

  it("gives the same generic error for a wrong password and an unknown email", async () => {
    const { user } = await signUp();
    const wrongPw = await request(app).post("/api/auth/login").send({ email: user.email, password: "nope-nope" }).expect(401);
    const noUser = await request(app).post("/api/auth/login").send({ email: "ghost@test.dev", password: "nope-nope" }).expect(401);
    expect(wrongPw.body).toEqual(noUser.body);
  });

  it("rejects a tampered session cookie", async () => {
    await request(app).get("/api/auth/me").set("Cookie", "ms_session=eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0.").expect(401);
  });

  it("updates the user's time zone", async () => {
    const { agent } = await signUp();
    const res = await agent.patch("/api/auth/me").send({ timeZone: "Europe/London" }).expect(200);
    expect(res.body.timeZone).toBe("Europe/London");
  });

  it("refuses non-JSON request bodies (form CSRF)", async () => {
    await request(app).post("/api/auth/login").type("form").send("email=a@b.c&password=x").expect(415);
  });

  it("returns JSON 404 for unknown endpoints", async () => {
    const res = await request(app).get("/api/nope").expect(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
