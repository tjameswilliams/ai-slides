import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
import { estimateTokens, getLLMConfig } from "../llm";
import { db, schema, newId, cleanupProject, createTestProject } from "../../__tests__/testHelper";

describe("estimateTokens", () => {
  test("returns 0 for empty string", () => {
    expect(estimateTokens("")).toBe(0);
  });

  test("returns 1 for 1-4 character strings", () => {
    expect(estimateTokens("a")).toBe(1);
    expect(estimateTokens("ab")).toBe(1);
    expect(estimateTokens("abc")).toBe(1);
    expect(estimateTokens("abcd")).toBe(1);
  });

  test("returns 2 for 5-8 character strings", () => {
    expect(estimateTokens("abcde")).toBe(2);
    expect(estimateTokens("abcdefgh")).toBe(2);
  });

  test("handles longer strings", () => {
    const text = "a".repeat(100);
    expect(estimateTokens(text)).toBe(25);
  });

  test("uses Math.ceil for non-divisible lengths", () => {
    // 7 / 4 = 1.75 => ceil => 2
    expect(estimateTokens("abcdefg")).toBe(2);
    // 9 / 4 = 2.25 => ceil => 3
    expect(estimateTokens("abcdefghi")).toBe(3);
  });
});

describe("getLLMConfig", () => {
  test("returns defaults when no settings exist", async () => {
    const config = await getLLMConfig();
    expect(config.apiBaseUrl).toBe("http://localhost:11434/v1");
    expect(config.apiKey).toBe("ollama");
    expect(config.model).toBe("llama3.2");
    expect(config.temperature).toBe(0.7);
    expect(config.maxOutputTokens).toBe(16384);
  });

  test("returns custom values when settings are in DB", async () => {
    const now = new Date().toISOString();
    // Insert custom settings
    await db.insert(schema.settings).values([
      { key: "apiBaseUrl", value: "http://custom:8080/v1", updatedAt: now },
      { key: "apiKey", value: "my-secret-key", updatedAt: now },
      { key: "model", value: "gpt-4", updatedAt: now },
      { key: "temperature", value: "0.3", updatedAt: now },
      { key: "maxOutputTokens", value: "8192", updatedAt: now },
    ]);

    try {
      const config = await getLLMConfig();
      expect(config.apiBaseUrl).toBe("http://custom:8080/v1");
      expect(config.apiKey).toBe("my-secret-key");
      expect(config.model).toBe("gpt-4");
      expect(config.temperature).toBe(0.3);
      expect(config.maxOutputTokens).toBe(8192);
    } finally {
      // Clean up settings
      for (const key of ["apiBaseUrl", "apiKey", "model", "temperature", "maxOutputTokens"]) {
        await db.delete(schema.settings).where(eq(schema.settings.key, key));
      }
    }
  });
});
