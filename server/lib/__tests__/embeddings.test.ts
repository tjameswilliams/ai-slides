import { describe, test, expect } from "bun:test";
import { cosineSimilarity, chunkPresentationText } from "../embeddings";

describe("cosineSimilarity", () => {
  test("returns 1.0 for identical vectors", () => {
    const a = [1, 2, 3];
    const result = cosineSimilarity(a, a);
    expect(result).toBeCloseTo(1.0, 5);
  });

  test("returns 1.0 for scaled identical vectors", () => {
    const a = [1, 2, 3];
    const b = [2, 4, 6];
    const result = cosineSimilarity(a, b);
    expect(result).toBeCloseTo(1.0, 5);
  });

  test("returns 0.0 for orthogonal vectors", () => {
    const a = [1, 0, 0];
    const b = [0, 1, 0];
    const result = cosineSimilarity(a, b);
    expect(result).toBeCloseTo(0.0, 5);
  });

  test("returns -1.0 for opposite vectors", () => {
    const a = [1, 2, 3];
    const b = [-1, -2, -3];
    const result = cosineSimilarity(a, b);
    expect(result).toBeCloseTo(-1.0, 5);
  });

  test("returns 0 for zero vector", () => {
    const a = [0, 0, 0];
    const b = [1, 2, 3];
    expect(cosineSimilarity(a, b)).toBe(0);
    expect(cosineSimilarity(b, a)).toBe(0);
  });

  test("returns 0 for two zero vectors", () => {
    const a = [0, 0, 0];
    expect(cosineSimilarity(a, a)).toBe(0);
  });
});

describe("chunkPresentationText", () => {
  test("returns empty array for empty input", () => {
    expect(chunkPresentationText([])).toEqual([]);
  });

  test("returns empty array for whitespace-only text", () => {
    const result = chunkPresentationText([{ slideIndex: 0, text: "   \n\n  " }]);
    expect(result).toEqual([]);
  });

  test("returns single chunk for short text", () => {
    const result = chunkPresentationText([{ slideIndex: 0, text: "Hello world" }]);
    expect(result).toHaveLength(1);
    expect(result[0].slideIndex).toBe(0);
    expect(result[0].chunk).toBe("Hello world");
  });

  test("preserves slideIndex", () => {
    const result = chunkPresentationText([
      { slideIndex: 3, text: "Slide three content" },
    ]);
    expect(result[0].slideIndex).toBe(3);
  });

  test("splits long text into multiple chunks at paragraph boundaries", () => {
    // Create text with paragraphs that exceed CHUNK_TARGET_CHARS (500)
    const para1 = "A".repeat(300);
    const para2 = "B".repeat(300);
    const para3 = "C".repeat(100);
    const text = `${para1}\n\n${para2}\n\n${para3}`;

    const result = chunkPresentationText([{ slideIndex: 0, text }]);
    expect(result.length).toBeGreaterThanOrEqual(2);
    // Each chunk should contain content
    for (const chunk of result) {
      expect(chunk.chunk.length).toBeGreaterThan(0);
    }
  });

  test("handles multiple slides", () => {
    const result = chunkPresentationText([
      { slideIndex: 0, text: "First slide content" },
      { slideIndex: 1, text: "Second slide content" },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].slideIndex).toBe(0);
    expect(result[1].slideIndex).toBe(1);
  });

  test("skips slides with empty text", () => {
    const result = chunkPresentationText([
      { slideIndex: 0, text: "" },
      { slideIndex: 1, text: "Has content" },
      { slideIndex: 2, text: "   " },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].slideIndex).toBe(1);
  });
});
