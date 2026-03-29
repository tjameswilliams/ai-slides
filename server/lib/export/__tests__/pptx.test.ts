import { describe, test, expect } from "bun:test";
import { exportToPptx } from "../pptx";

const basePres = { title: "Test Presentation", width: 1920, height: 1080 };

describe("exportToPptx", () => {
  test("creates valid ArrayBuffer with PK header", async () => {
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ffffff", backgroundImage: null, notesText: null },
        elements: [],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    const bytes = new Uint8Array(result);
    // ZIP/PPTX magic bytes: PK (0x50, 0x4B)
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  test("handles empty slides array", async () => {
    const result = await exportToPptx(basePres, []);
    expect(result).toBeInstanceOf(ArrayBuffer);
    const bytes = new Uint8Array(result);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  test("exports text elements", async () => {
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ffffff", backgroundImage: null, notesText: null },
        elements: [
          {
            type: "text",
            x: 100,
            y: 50,
            width: 400,
            height: 200,
            rotation: 0,
            content: "Hello World",
            styleJson: JSON.stringify({ fontSize: 24, color: "#000000", fontFamily: "Arial" }),
            chartDataJson: null,
            visible: true,
          },
        ],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    expect(result.byteLength).toBeGreaterThan(0);
  });

  test("exports shape elements", async () => {
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ffffff", backgroundImage: null, notesText: null },
        elements: [
          {
            type: "shape",
            x: 200,
            y: 200,
            width: 150,
            height: 150,
            rotation: 0,
            content: "circle",
            styleJson: JSON.stringify({ fill: "#3b82f6" }),
            chartDataJson: null,
            visible: true,
          },
        ],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    expect(result.byteLength).toBeGreaterThan(0);
  });

  test("exports image elements with data URI", async () => {
    // Use a tiny 1x1 transparent PNG as a data URI to avoid network calls
    const tinyPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ffffff", backgroundImage: null, notesText: null },
        elements: [
          {
            type: "image",
            x: 0,
            y: 0,
            width: 960,
            height: 540,
            rotation: 0,
            content: tinyPng,
            styleJson: null,
            chartDataJson: null,
            visible: true,
          },
        ],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    expect(result.byteLength).toBeGreaterThan(0);
  });

  test("skips invisible elements", async () => {
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ffffff", backgroundImage: null, notesText: null },
        elements: [
          {
            type: "text",
            x: 100,
            y: 100,
            width: 400,
            height: 200,
            rotation: 0,
            content: "Hidden",
            styleJson: null,
            chartDataJson: null,
            visible: false,
          },
        ],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    // Still a valid PPTX even with no visible elements
    const bytes = new Uint8Array(result);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  test("handles slides with background color", async () => {
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ff0000", backgroundImage: null, notesText: null },
        elements: [],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    expect(result.byteLength).toBeGreaterThan(0);
  });

  test("handles slides with notes", async () => {
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ffffff", backgroundImage: null, notesText: "Speaker notes here" },
        elements: [],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    expect(result.byteLength).toBeGreaterThan(0);
  });

  test("handles multiple slides with mixed elements", async () => {
    const result = await exportToPptx(basePres, [
      {
        slide: { order: 0, backgroundColor: "#ffffff", backgroundImage: null, notesText: null },
        elements: [
          {
            type: "text",
            x: 100,
            y: 50,
            width: 400,
            height: 100,
            rotation: 0,
            content: "Title Slide",
            styleJson: JSON.stringify({ fontSize: 36, fontWeight: "bold" }),
            chartDataJson: null,
            visible: true,
          },
        ],
      },
      {
        slide: { order: 1, backgroundColor: "#000000", backgroundImage: null, notesText: "Slide 2 notes" },
        elements: [
          {
            type: "text",
            x: 50,
            y: 50,
            width: 300,
            height: 80,
            rotation: 0,
            content: "Body text",
            styleJson: JSON.stringify({ fontSize: 18, color: "#ffffff" }),
            chartDataJson: null,
            visible: true,
          },
          {
            type: "shape",
            x: 500,
            y: 200,
            width: 200,
            height: 200,
            rotation: 45,
            content: "rectangle",
            styleJson: JSON.stringify({ fill: "#ff0000" }),
            chartDataJson: null,
            visible: true,
          },
        ],
      },
    ]);
    expect(result).toBeInstanceOf(ArrayBuffer);
    const bytes = new Uint8Array(result);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });
});
