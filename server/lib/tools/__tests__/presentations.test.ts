import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { executePresentationTool } from "../presentations";
import {
  createTestProject,
  createTestPresentation,
  createTestSlide,
  createTestElement,
  cleanupProject,
} from "../../../__tests__/testHelper";

let projectId: string;

beforeAll(async () => {
  projectId = await createTestProject("Presentations Test");
});

afterAll(async () => {
  await cleanupProject(projectId);
});

describe("create_presentation", () => {
  test("creates a presentation with title", async () => {
    const res = await executePresentationTool("create_presentation", { title: "My Deck" }, projectId);
    expect(res.success).toBe(true);
    const result = res.result as any;
    expect(result.presentation.title).toBe("My Deck");
    expect(result.presentation.projectId).toBe(projectId);
    expect(result.presentation.width).toBe(1920);
    expect(result.presentation.height).toBe(1080);
    expect(result.presentation.theme).toBe("default");
  });

  test("creates with custom dimensions and theme", async () => {
    const res = await executePresentationTool(
      "create_presentation",
      { title: "Custom", width: 1280, height: 720, theme: "dark", description: "A dark deck" },
      projectId
    );
    expect(res.success).toBe(true);
    const pres = (res.result as any).presentation;
    expect(pres.width).toBe(1280);
    expect(pres.height).toBe(720);
    expect(pres.theme).toBe("dark");
    expect(pres.description).toBe("A dark deck");
  });
});

describe("get_presentation", () => {
  test("returns a presentation by ID", async () => {
    const pres = await createTestPresentation(projectId, "Get Test");
    const res = await executePresentationTool("get_presentation", { presentation_id: pres.id }, projectId);
    expect(res.success).toBe(true);
    expect((res.result as any).presentation.title).toBe("Get Test");
  });

  test("returns failure for non-existent ID", async () => {
    const res = await executePresentationTool("get_presentation", { presentation_id: "nonexistent" }, projectId);
    expect(res.success).toBe(false);
  });
});

describe("list_presentations", () => {
  test("returns all presentations in project", async () => {
    const res = await executePresentationTool("list_presentations", {}, projectId);
    expect(res.success).toBe(true);
    const presentations = (res.result as any).presentations;
    expect(Array.isArray(presentations)).toBe(true);
    expect(presentations.length).toBeGreaterThanOrEqual(1);
    // All should belong to our project
    for (const p of presentations) {
      expect(p.projectId).toBe(projectId);
    }
  });
});

describe("update_presentation", () => {
  test("updates title", async () => {
    const pres = await createTestPresentation(projectId, "Old Title");
    const res = await executePresentationTool(
      "update_presentation",
      { presentation_id: pres.id, title: "New Title" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).presentation.title).toBe("New Title");
  });

  test("updates description", async () => {
    const pres = await createTestPresentation(projectId, "Desc Test");
    const res = await executePresentationTool(
      "update_presentation",
      { presentation_id: pres.id, description: "Updated desc" },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).presentation.description).toBe("Updated desc");
  });

  test("updates width and height", async () => {
    const pres = await createTestPresentation(projectId, "Resize Test");
    const res = await executePresentationTool(
      "update_presentation",
      { presentation_id: pres.id, width: 3840, height: 2160 },
      projectId
    );
    expect(res.success).toBe(true);
    const updated = (res.result as any).presentation;
    expect(updated.width).toBe(3840);
    expect(updated.height).toBe(2160);
  });

  test("returns failure for non-existent presentation", async () => {
    const res = await executePresentationTool(
      "update_presentation",
      { presentation_id: "nonexistent", title: "Nope" },
      projectId
    );
    // The update runs but then the select returns nothing
    expect(res.success).toBe(false);
  });
});

describe("delete_presentation", () => {
  test("deletes a presentation", async () => {
    const pres = await createTestPresentation(projectId, "To Delete");
    const res = await executePresentationTool(
      "delete_presentation",
      { presentation_id: pres.id },
      projectId
    );
    expect(res.success).toBe(true);
    expect((res.result as any).message).toContain("Deleted");

    // Verify it's gone
    const getRes = await executePresentationTool("get_presentation", { presentation_id: pres.id }, projectId);
    expect(getRes.success).toBe(false);
  });
});

describe("get_presentation_status", () => {
  test("returns slide and element counts", async () => {
    const pres = await createTestPresentation(projectId, "Status Test");
    const slide = await createTestSlide(pres.id, 0);
    await createTestElement(slide.id, "text", { content: "Hello" });
    await createTestElement(slide.id, "shape", { content: "rectangle" });

    const res = await executePresentationTool("get_presentation_status", {}, projectId);
    expect(res.success).toBe(true);
    const result = res.result as any;
    expect(result.project.id).toBe(projectId);
    expect(result.stats.presentationCount).toBeGreaterThanOrEqual(1);

    // Find our specific presentation in the summary
    const statusPres = result.presentations.find((p: any) => p.id === pres.id);
    expect(statusPres).toBeTruthy();
    expect(statusPres.slideCount).toBe(1);
    expect(statusPres.elementCount).toBe(2);
  });
});
