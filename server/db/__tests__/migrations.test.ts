import { describe, test, expect } from "bun:test";
import { db, schema } from "../../db/client";
import { sqlite } from "../../db/client";

describe("migrations", () => {
  test("runMigrations can be called again without error (idempotent)", async () => {
    // Importing client already ran migrations. Importing and calling again
    // should be a no-op since version is already current.
    const { runMigrations } = await import("../../db/migrations");
    expect(() => runMigrations(sqlite)).not.toThrow();
  });

  test("_schema_meta table exists and has version info", () => {
    const row = sqlite
      .query("SELECT value FROM _schema_meta WHERE key = 'version'")
      .get() as { value: string } | null;

    expect(row).not.toBeNull();
    expect(parseInt(row!.value, 10)).toBeGreaterThanOrEqual(1);
  });

  test("all expected tables exist", () => {
    const expectedTables = [
      "projects",
      "presentations",
      "slides",
      "elements",
      "settings",
      "events",
      "chat_messages",
      "presentation_embeddings",
      "mcp_servers",
    ];

    const rows = sqlite
      .query("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[];
    const tableNames = rows.map((r) => r.name);

    for (const table of expectedTables) {
      expect(tableNames).toContain(table);
    }
  });
});
