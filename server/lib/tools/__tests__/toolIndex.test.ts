import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { getToolDefinitions, getToolNames, executeToolCall } from "../index";
import { createTestProject, createTestPresentation, cleanupProject } from "../../../__tests__/testHelper";

let projectId: string;

beforeAll(async () => {
  projectId = await createTestProject("ToolIndex Test");
});

afterAll(async () => {
  await cleanupProject(projectId);
});

describe("getToolDefinitions", () => {
  test("returns non-empty array", () => {
    const defs = getToolDefinitions();
    expect(Array.isArray(defs)).toBe(true);
    expect(defs.length).toBeGreaterThan(0);
  });

  test("each definition has expected structure", () => {
    const defs = getToolDefinitions();
    for (const def of defs) {
      expect(def.type).toBe("function");
      expect(typeof def.function.name).toBe("string");
      expect(typeof def.function.description).toBe("string");
      expect(def.function.parameters).toBeDefined();
      expect(def.function.parameters.type).toBe("object");
    }
  });

  test("includes known presentation tools", () => {
    const names = getToolDefinitions().map((d) => d.function.name);
    expect(names).toContain("create_presentation");
    expect(names).toContain("create_slide");
    expect(names).toContain("add_text_element");
  });
});

describe("getToolNames", () => {
  test("returns array of strings", () => {
    const names = getToolNames();
    expect(Array.isArray(names)).toBe(true);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(typeof name).toBe("string");
    }
  });

  test("includes known tool names", () => {
    const names = getToolNames();
    expect(names).toContain("create_presentation");
    expect(names).toContain("get_presentation");
    expect(names).toContain("create_slide");
    expect(names).toContain("get_slide");
    expect(names).toContain("add_text_element");
    expect(names).toContain("delete_element");
  });
});

describe("executeToolCall", () => {
  test("returns error for unknown tool", async () => {
    const res = await executeToolCall("nonexistent_tool", {}, projectId);
    expect(res.success).toBe(false);
    expect(String(res.result)).toContain("Unknown tool");
  });

  test("routes to create_presentation handler", async () => {
    const res = await executeToolCall(
      "create_presentation",
      { title: "Routed Test" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).presentation.title).toBe("Routed Test");
  });

  test("routes to create_slide handler", async () => {
    const pres = await createTestPresentation(projectId, "Route Slide Test");
    const res = await executeToolCall(
      "create_slide",
      { presentation_id: pres.id },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).slide).toBeDefined();
  });

  test("injects projectId into args if not provided", async () => {
    const res = await executeToolCall("list_presentations", {}, projectId);
    expect(res.success).toBe(true);
  });
});
