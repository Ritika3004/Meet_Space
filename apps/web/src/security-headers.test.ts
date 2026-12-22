// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { securityHeaders } from "../security-headers";

describe("security headers", () => {
  it("vercel.json sends exactly the headers the tested preview server sends", () => {
    const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as { headers: { headers: { key: string; value: string }[] }[] };
    const deployed = Object.fromEntries(vercel.headers[0]!.headers.map((h) => [h.key, h.value]));
    expect(deployed).toEqual(securityHeaders);
  });
  it("forbids inline scripts and third-party origins", () => {
    const csp = securityHeaders["Content-Security-Policy"]!;
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
