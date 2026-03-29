import { describe, test, expect } from "bun:test";
import { app } from "../index";

describe("Hono app", () => {
  test("GET /api/health returns { ok: true }", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true });
  });

  test("GET /api/present/network-info returns lanIp and port", async () => {
    const res = await app.request("/api/present/network-info");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("lanIp");
    expect(body).toHaveProperty("port");
    expect(typeof body.lanIp).toBe("string");
    expect(typeof body.port).toBe("number");
  });

  test("unknown API route returns 404", async () => {
    const res = await app.request("/api/nonexistent-route");

    expect(res.status).toBe(404);
  });
});
