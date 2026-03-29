import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { executeSlideTool } from "../slides";
import {
  createTestProject,
  createTestPresentation,
  createTestSlide,
  createTestElement,
  cleanupProject,
} from "../../../__tests__/testHelper";

let projectId: string;
let presentationId: string;

beforeAll(async () => {
  projectId = await createTestProject("Slides Test");
  const pres = await createTestPresentation(projectId, "Slide Test Pres");
  presentationId = pres.id;
});

afterAll(async () => {
  await cleanupProject(projectId);
});

describe("create_slide", () => {
  test("auto-orders at end when no order specified", async () => {
    const res1 = await executeSlideTool("create_slide", { presentation_id: presentationId }, projectId);
    expect(res1.success).toBe(true);
    const slide1 = (res1.result as any).slide;
    expect(slide1.order).toBe(0);

    const res2 = await executeSlideTool("create_slide", { presentation_id: presentationId }, projectId);
    expect(res2.success).toBe(true);
    const slide2 = (res2.result as any).slide;
    expect(slide2.order).toBe(1);
  });

  test("uses explicit order when provided", async () => {
    const res = await executeSlideTool(
      "create_slide",
      { presentation_id: presentationId, order: 10 },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).slide.order).toBe(10);
  });

  test("sets background color", async () => {
    const res = await executeSlideTool(
      "create_slide",
      { presentation_id: presentationId, background_color: "#ff0000" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).slide.backgroundColor).toBe("#ff0000");
  });
});

describe("get_slide", () => {
  test("returns slide with elements", async () => {
    const slide = await createTestSlide(presentationId, 20);
    await createTestElement(slide.id, "text", { content: "Test text" });

    const res = await executeSlideTool("get_slide", { slide_id: slide.id }, projectId);
    expect(res.success).toBe(true);
    const result = res.result as any;
    expect(result.slide.id).toBe(slide.id);
    expect(result.elements).toHaveLength(1);
    expect(result.elements[0].content).toBe("Test text");
  });

  test("returns failure for non-existent slide", async () => {
    const res = await executeSlideTool("get_slide", { slide_id: "nonexistent" }, projectId);
    expect(res.success).toBe(false);
  });
});

describe("delete_slide", () => {
  test("deletes a slide", async () => {
    const slide = await createTestSlide(presentationId, 30);
    const res = await executeSlideTool("delete_slide", { slide_id: slide.id }, projectId);
    expect(res.success).toBe(true);
    expect((res.result as any).message).toContain("Deleted");

    // Verify it's gone
    const getRes = await executeSlideTool("get_slide", { slide_id: slide.id }, projectId);
    expect(getRes.success).toBe(false);
  });
});

describe("reorder_slide", () => {
  test("moves a slide to a new position", async () => {
    // Create a fresh presentation for reorder test
    const pres = await createTestPresentation(projectId, "Reorder Pres");
    const s0 = await createTestSlide(pres.id, 0);
    const s1 = await createTestSlide(pres.id, 1);
    const s2 = await createTestSlide(pres.id, 2);

    // Move slide 2 to position 0
    const res = await executeSlideTool(
      "reorder_slide",
      { slide_id: s2.id, new_order: 0 },
      projectId
    );
    expect(res.success).toBe(true);

    // Verify the new order
    const getS2 = await executeSlideTool("get_slide", { slide_id: s2.id }, projectId);
    expect((getS2.result as any).slide.order).toBe(0);
    const getS0 = await executeSlideTool("get_slide", { slide_id: s0.id }, projectId);
    expect((getS0.result as any).slide.order).toBe(1);
    const getS1 = await executeSlideTool("get_slide", { slide_id: s1.id }, projectId);
    expect((getS1.result as any).slide.order).toBe(2);
  });

  test("returns failure for non-existent slide", async () => {
    const res = await executeSlideTool("reorder_slide", { slide_id: "nope", new_order: 0 }, projectId);
    expect(res.success).toBe(false);
  });
});

describe("duplicate_slide", () => {
  test("clones slide with elements", async () => {
    const slide = await createTestSlide(presentationId, 40);
    await createTestElement(slide.id, "text", { content: "Clone me" });
    await createTestElement(slide.id, "shape", { content: "circle" });

    const res = await executeSlideTool("duplicate_slide", { slide_id: slide.id }, projectId);
    expect(res.success).toBe(true);
    const result = res.result as any;
    expect(result.elementCount).toBe(2);
    expect(result.slide.id).not.toBe(slide.id);

    // Verify the new slide has its own elements
    const getRes = await executeSlideTool("get_slide", { slide_id: result.slide.id }, projectId);
    const newElements = (getRes.result as any).elements;
    expect(newElements).toHaveLength(2);
    // Elements should have different IDs
    const origGet = await executeSlideTool("get_slide", { slide_id: slide.id }, projectId);
    const origElements = (origGet.result as any).elements;
    const newIds = new Set(newElements.map((e: any) => e.id));
    for (const orig of origElements) {
      expect(newIds.has(orig.id)).toBe(false);
    }
  });

  test("returns failure for non-existent slide", async () => {
    const res = await executeSlideTool("duplicate_slide", { slide_id: "nonexistent" }, projectId);
    expect(res.success).toBe(false);
  });
});

describe("set_slide_background", () => {
  test("sets background color", async () => {
    const slide = await createTestSlide(presentationId, 50);
    const res = await executeSlideTool(
      "set_slide_background",
      { slide_id: slide.id, background_color: "#000000" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).slide.backgroundColor).toBe("#000000");
  });

  test("sets background image", async () => {
    const slide = await createTestSlide(presentationId, 51);
    const res = await executeSlideTool(
      "set_slide_background",
      { slide_id: slide.id, background_image: "http://example.com/bg.jpg" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).slide.backgroundImage).toBe("http://example.com/bg.jpg");
  });
});

describe("set_slide_notes", () => {
  test("sets speaker notes", async () => {
    const slide = await createTestSlide(presentationId, 60);
    const res = await executeSlideTool(
      "set_slide_notes",
      { slide_id: slide.id, notes: "Remember to mention the budget" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).slide.notesText).toBe("Remember to mention the budget");
  });

  test("returns failure for non-existent slide", async () => {
    const res = await executeSlideTool(
      "set_slide_notes",
      { slide_id: "nonexistent", notes: "test" },
      projectId
    );
    expect(res.success).toBe(false);
  });
});
