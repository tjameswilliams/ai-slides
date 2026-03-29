import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { executeElementTool } from "../elements";
import {
  createTestProject,
  createTestPresentation,
  createTestSlide,
  createTestElement,
  cleanupProject,
} from "../../../__tests__/testHelper";

let projectId: string;
let slideId: string;

beforeAll(async () => {
  projectId = await createTestProject("Elements Test");
  const pres = await createTestPresentation(projectId, "Element Test Pres");
  const slide = await createTestSlide(pres.id, 0);
  slideId = slide.id;
});

afterAll(async () => {
  await cleanupProject(projectId);
});

describe("add_text_element", () => {
  test("adds a text element with position and content", async () => {
    const res = await executeElementTool(
      "add_text_element",
      { slide_id: slideId, content: "Hello", x: 10, y: 20, width: 300, height: 100 },
      projectId
    );
    expect(res.success).toBe(true);
    const el = (res.result as any).element;
    expect(el.type).toBe("text");
    expect(el.content).toBe("Hello");
    expect(el.x).toBe(10);
    expect(el.y).toBe(20);
    expect(el.width).toBe(300);
    expect(el.height).toBe(100);
  });

  test("accepts style_json", async () => {
    const res = await executeElementTool(
      "add_text_element",
      {
        slide_id: slideId,
        content: "Styled",
        x: 0,
        y: 0,
        width: 200,
        height: 50,
        style_json: { fontSize: 24, color: "#ff0000" },
      },
      projectId
    );
    expect(res.success).toBe(true);
    const el = (res.result as any).element;
    expect(el.styleJson.fontSize).toBe(24);
    expect(el.styleJson.color).toBe("#ff0000");
  });
});

describe("add_image_element", () => {
  test("adds an image element", async () => {
    const res = await executeElementTool(
      "add_image_element",
      { slide_id: slideId, content: "http://example.com/img.png", x: 50, y: 50, width: 400, height: 300 },
      projectId
    );
    expect(res.success).toBe(true);
    const el = (res.result as any).element;
    expect(el.type).toBe("image");
    expect(el.content).toBe("http://example.com/img.png");
  });
});

describe("add_shape_element", () => {
  test("adds a shape element", async () => {
    const res = await executeElementTool(
      "add_shape_element",
      { slide_id: slideId, shape_type: "circle", x: 100, y: 100, width: 150, height: 150 },
      projectId
    );
    expect(res.success).toBe(true);
    const el = (res.result as any).element;
    expect(el.type).toBe("shape");
    expect(el.content).toBe("circle");
  });

  test("accepts style_json for shapes", async () => {
    const res = await executeElementTool(
      "add_shape_element",
      {
        slide_id: slideId,
        shape_type: "rectangle",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        style_json: { fill: "#00ff00", stroke: "#000000" },
      },
      projectId
    );
    expect(res.success).toBe(true);
    const el = (res.result as any).element;
    expect(el.styleJson.fill).toBe("#00ff00");
  });
});

describe("update_element", () => {
  test("updates position", async () => {
    const el = await createTestElement(slideId, "text", { content: "Move me" });
    const res = await executeElementTool(
      "update_element",
      { element_id: el.id, x: 500, y: 400 },
      projectId
    );
    expect(res.success).toBe(true);
    const updated = (res.result as any).element;
    expect(updated.x).toBe(500);
    expect(updated.y).toBe(400);
  });

  test("updates content", async () => {
    const el = await createTestElement(slideId, "text", { content: "Old" });
    const res = await executeElementTool(
      "update_element",
      { element_id: el.id, content: "New" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).element.content).toBe("New");
  });

  test("updates style_json (replaces)", async () => {
    const el = await createTestElement(slideId, "text", {
      content: "Styled",
      styleJson: JSON.stringify({ fontSize: 16 }),
    });
    const res = await executeElementTool(
      "update_element",
      { element_id: el.id, style_json: { fontSize: 24, color: "red" } },
      projectId
    );
    expect(res.success).toBe(true);
    const style = (res.result as any).element.styleJson;
    expect(style.fontSize).toBe(24);
    expect(style.color).toBe("red");
  });

  test("returns failure for non-existent element", async () => {
    const res = await executeElementTool(
      "update_element",
      { element_id: "nonexistent", content: "test" },
      projectId
    );
    expect(res.success).toBe(false);
  });
});

describe("delete_element", () => {
  test("deletes an element", async () => {
    const el = await createTestElement(slideId, "text", { content: "Delete me" });
    const res = await executeElementTool("delete_element", { element_id: el.id }, projectId);
    expect(res.success).toBe(true);

    // Verify it's gone
    const getRes = await executeElementTool("get_element", { element_id: el.id }, projectId);
    expect(getRes.success).toBe(false);
  });
});

describe("get_element", () => {
  test("returns element details with parsed styleJson", async () => {
    const el = await createTestElement(slideId, "text", {
      content: "Get me",
      styleJson: JSON.stringify({ fontSize: 20 }),
    });
    const res = await executeElementTool("get_element", { element_id: el.id }, projectId);
    expect(res.success).toBe(true);
    const result = (res.result as any).element;
    expect(result.content).toBe("Get me");
    expect(result.styleJson.fontSize).toBe(20);
  });

  test("returns failure for non-existent element", async () => {
    const res = await executeElementTool("get_element", { element_id: "nonexistent" }, projectId);
    expect(res.success).toBe(false);
  });
});

describe("list_slide_elements", () => {
  test("lists all elements on a slide", async () => {
    // Create a fresh slide for this test
    const pres = await createTestPresentation(projectId, "List Elements Pres");
    const slide = await createTestSlide(pres.id, 0);
    await createTestElement(slide.id, "text", { content: "First" });
    await createTestElement(slide.id, "image", { content: "http://img.png" });

    const res = await executeElementTool("list_slide_elements", { slide_id: slide.id }, projectId);
    expect(res.success).toBe(true);
    const elements = (res.result as any).elements;
    expect(elements).toHaveLength(2);
  });

  test("returns empty array for slide with no elements", async () => {
    const pres = await createTestPresentation(projectId, "Empty Slide Pres");
    const slide = await createTestSlide(pres.id, 0);

    const res = await executeElementTool("list_slide_elements", { slide_id: slide.id }, projectId);
    expect(res.success).toBe(true);
    expect((res.result as any).elements).toHaveLength(0);
  });
});

describe("set_element_style", () => {
  test("merges with existing style", async () => {
    const el = await createTestElement(slideId, "text", {
      content: "Merge style",
      styleJson: JSON.stringify({ fontSize: 16, color: "blue" }),
    });

    const res = await executeElementTool(
      "set_element_style",
      { element_id: el.id, style: { fontWeight: "bold", color: "red" } },
      projectId
    );
    expect(res.success).toBe(true);
    const style = (res.result as any).element.styleJson;
    // Original fontSize preserved
    expect(style.fontSize).toBe(16);
    // color overridden
    expect(style.color).toBe("red");
    // new property added
    expect(style.fontWeight).toBe("bold");
  });

  test("returns failure for non-existent element", async () => {
    const res = await executeElementTool(
      "set_element_style",
      { element_id: "nonexistent", style: { color: "red" } },
      projectId
    );
    expect(res.success).toBe(false);
  });
});

describe("set_element_position", () => {
  test("updates position and size", async () => {
    const el = await createTestElement(slideId, "text", { content: "Position" });
    const res = await executeElementTool(
      "set_element_position",
      { element_id: el.id, x: 200, y: 300, width: 500, height: 250 },
      projectId
    );
    expect(res.success).toBe(true);
    const updated = (res.result as any).element;
    expect(updated.x).toBe(200);
    expect(updated.y).toBe(300);
    expect(updated.width).toBe(500);
    expect(updated.height).toBe(250);
  });

  test("updates rotation", async () => {
    const el = await createTestElement(slideId, "shape", { content: "rectangle" });
    const res = await executeElementTool(
      "set_element_position",
      { element_id: el.id, rotation: 45 },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).element.rotation).toBe(45);
  });

  test("returns failure for non-existent element", async () => {
    const res = await executeElementTool(
      "set_element_position",
      { element_id: "nonexistent", x: 0 },
      projectId
    );
    expect(res.success).toBe(false);
  });
});

describe("set_element_z_order", () => {
  test("bring_front sets z-index above all siblings", async () => {
    const pres = await createTestPresentation(projectId, "Z-Order Pres");
    const slide = await createTestSlide(pres.id, 0);
    const el1 = await createTestElement(slide.id, "text", { content: "Back" });
    const el2 = await createTestElement(slide.id, "text", { content: "Front" });

    const res = await executeElementTool(
      "set_element_z_order",
      { element_id: el1.id, action: "bring_front" },
      projectId
    );
    expect(res.success).toBe(true);
    const newZ = (res.result as any).element.zIndex;
    expect(newZ).toBeGreaterThan(el2.zIndex);
  });

  test("send_back sets z-index below all siblings", async () => {
    const pres = await createTestPresentation(projectId, "Z-Back Pres");
    const slide = await createTestSlide(pres.id, 0);
    const el1 = await createTestElement(slide.id, "text", { content: "A" });
    const el2 = await createTestElement(slide.id, "text", { content: "B" });

    const res = await executeElementTool(
      "set_element_z_order",
      { element_id: el2.id, action: "send_back" },
      projectId
    );
    expect(res.success).toBe(true);
    const newZ = (res.result as any).element.zIndex;
    expect(newZ).toBeLessThan(el1.zIndex);
  });

  test("sets specific z_index value", async () => {
    const el = await createTestElement(slideId, "text", { content: "Z" });
    const res = await executeElementTool(
      "set_element_z_order",
      { element_id: el.id, z_index: 42 },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).element.zIndex).toBe(42);
  });

  test("returns failure when neither action nor z_index provided", async () => {
    const el = await createTestElement(slideId, "text", { content: "No action" });
    const res = await executeElementTool(
      "set_element_z_order",
      { element_id: el.id },
      projectId
    );
    expect(res.success).toBe(false);
  });

  test("returns failure for non-existent element", async () => {
    const res = await executeElementTool(
      "set_element_z_order",
      { element_id: "nonexistent", action: "bring_front" },
      projectId
    );
    expect(res.success).toBe(false);
  });
});
