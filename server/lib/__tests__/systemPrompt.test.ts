import { describe, test, expect } from "bun:test";
import { getSystemPrompt } from "../systemPrompt";

describe("getSystemPrompt", () => {
  test("returns a string with expected canvas dimensions", () => {
    const prompt = getSystemPrompt({});
    expect(typeof prompt).toBe("string");
    expect(prompt).toContain("960");
    expect(prompt).toContain("540");
  });

  test("includes element type descriptions", () => {
    const prompt = getSystemPrompt({});
    expect(prompt).toContain("text");
    expect(prompt).toContain("image");
    expect(prompt).toContain("shape");
    expect(prompt).toContain("chart");
  });

  test("includes tool usage guidance", () => {
    const prompt = getSystemPrompt({});
    expect(prompt).toContain("get_slide");
    expect(prompt).toContain("update_element");
    expect(prompt).toContain("get_presentation_status");
    expect(prompt).toContain("list_slide_elements");
  });

  test("includes project name when provided", () => {
    const prompt = getSystemPrompt({ projectName: "My Cool Project" });
    expect(prompt).toContain("My Cool Project");
    expect(prompt).toContain("Current Project");
  });

  test("includes presentation context when provided", () => {
    const prompt = getSystemPrompt({
      presentations: [
        { id: "pres-1", title: "Q4 Report", slideCount: 5 },
        { id: "pres-2", title: "Team Update", slideCount: 3 },
      ],
    });
    expect(prompt).toContain("Q4 Report");
    expect(prompt).toContain("Team Update");
    expect(prompt).toContain("pres-1");
    expect(prompt).toContain("5 slides");
  });

  test("shows no-presentations message when list is empty", () => {
    const prompt = getSystemPrompt({ presentations: [] });
    expect(prompt).toContain("No presentations yet");
  });

  test("includes active presentation info", () => {
    const prompt = getSystemPrompt({
      activePresentationId: "pres-abc",
      activePresentationTitle: "Active Deck",
    });
    expect(prompt).toContain("Active Deck");
    expect(prompt).toContain("pres-abc");
    expect(prompt).toContain("Active Presentation");
  });

  test("includes slide details when provided", () => {
    const prompt = getSystemPrompt({
      slides: [
        { id: "slide-1", order: 0, elementCount: 3, elementSummary: "2 text, 1 image" },
        { id: "slide-2", order: 1, elementCount: 1, elementSummary: "1 shape" },
      ],
      activeSlideId: "slide-1",
    });
    expect(prompt).toContain("slide-1");
    expect(prompt).toContain("ACTIVE");
    expect(prompt).toContain("3 elements");
    expect(prompt).toContain("2 text, 1 image");
  });

  test("includes active slide element details", () => {
    const prompt = getSystemPrompt({
      activeSlideId: "slide-1",
      activeSlideElements: [
        {
          id: "el-1",
          type: "text",
          x: 100,
          y: 50,
          width: 400,
          height: 200,
          content: "Hello World",
          styleJson: null,
          chartDataJson: null,
        },
      ],
    });
    expect(prompt).toContain("el-1");
    expect(prompt).toContain("text");
    expect(prompt).toContain("Hello World");
    expect(prompt).toContain("100");
    expect(prompt).toContain("50");
  });

  test("includes selected element info", () => {
    const prompt = getSystemPrompt({
      selectedElementIds: ["el-a", "el-b"],
      selectedElementSummary: "Two text boxes",
    });
    expect(prompt).toContain("el-a");
    expect(prompt).toContain("el-b");
    expect(prompt).toContain("Two text boxes");
    expect(prompt).toContain("Selected Elements");
  });

  test("works with completely empty context", () => {
    const prompt = getSystemPrompt({});
    expect(typeof prompt).toBe("string");
    expect(prompt.length).toBeGreaterThan(100);
  });
});
