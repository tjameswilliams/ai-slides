import { describe, test, expect, afterAll } from "bun:test";
import { app } from "../../index";
import { db, schema, eq } from "../../__tests__/testHelper";

describe("Settings API", () => {
  const testKeys = ["test_key_1", "test_key_2", "test_key_3"];

  afterAll(async () => {
    // Clean up test settings
    for (const key of testKeys) {
      await db.delete(schema.settings).where(eq(schema.settings.key, key));
    }
  });

  describe("GET /api/settings", () => {
    test("returns settings as key-value object", async () => {
      const res = await app.request("/api/settings", { method: "GET" });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(typeof data).toBe("object");
      expect(Array.isArray(data)).toBe(false);
    });
  });

  describe("PUT /api/settings", () => {
    test("creates new settings", async () => {
      const res = await app.request("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test_key_1: "value1",
          test_key_2: "value2",
        }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.test_key_1).toBe("value1");
      expect(data.test_key_2).toBe("value2");
    });

    test("updates existing settings (upsert)", async () => {
      const res = await app.request("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test_key_1: "updated_value1",
        }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.test_key_1).toBe("updated_value1");
      // test_key_2 should still be present
      expect(data.test_key_2).toBe("value2");
    });

    test("ignores non-string values", async () => {
      const res = await app.request("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test_key_3: "valid",
          ignored_number: 42,
          ignored_bool: true,
          ignored_null: null,
        }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.test_key_3).toBe("valid");
      expect(data.ignored_number).toBeUndefined();
      expect(data.ignored_bool).toBeUndefined();
      expect(data.ignored_null).toBeUndefined();
    });

    test("returns all settings after update", async () => {
      // Verify GET returns what PUT set
      const res = await app.request("/api/settings", { method: "GET" });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.test_key_1).toBe("updated_value1");
      expect(data.test_key_2).toBe("value2");
      expect(data.test_key_3).toBe("valid");
    });
  });
});
