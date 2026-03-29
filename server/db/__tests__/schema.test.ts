import { describe, test, expect, afterEach } from "bun:test";
import {
  db,
  schema,
  eq,
  createTestProject,
  createTestPresentation,
  createTestSlide,
  createTestElement,
  cleanupProject,
} from "../../__tests__/testHelper";

describe("database schema", () => {
  const projectIds: string[] = [];

  afterEach(async () => {
    for (const id of projectIds) {
      await cleanupProject(id);
    }
    projectIds.length = 0;
  });

  test("insert and query a project", async () => {
    const projectId = await createTestProject("Schema Test Project");
    projectIds.push(projectId);

    const [project] = await db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, projectId));

    expect(project).toBeDefined();
    expect(project.id).toBe(projectId);
    expect(project.name).toBe("Schema Test Project");
    expect(project.description).toBe("");
    expect(project.createdAt).toBeTruthy();
    expect(project.updatedAt).toBeTruthy();
  });

  test("insert and query a presentation with projectId FK", async () => {
    const projectId = await createTestProject("Pres FK Test");
    projectIds.push(projectId);

    const pres = await createTestPresentation(projectId, "My Presentation");

    expect(pres).toBeDefined();
    expect(pres.projectId).toBe(projectId);
    expect(pres.title).toBe("My Presentation");
    expect(pres.width).toBe(1920);
    expect(pres.height).toBe(1080);
    expect(pres.theme).toBe("default");
    expect(pres.description).toBe("");
  });

  test("insert a slide and verify order field", async () => {
    const projectId = await createTestProject("Slide Order Test");
    projectIds.push(projectId);
    const pres = await createTestPresentation(projectId);

    const slide0 = await createTestSlide(pres.id, 0);
    const slide1 = await createTestSlide(pres.id, 1);
    const slide5 = await createTestSlide(pres.id, 5);

    expect(slide0.order).toBe(0);
    expect(slide1.order).toBe(1);
    expect(slide5.order).toBe(5);
    expect(slide0.backgroundColor).toBe("#ffffff");
    expect(slide0.notesText).toBe("");
  });

  test("insert an element and verify default values", async () => {
    const projectId = await createTestProject("Element Defaults Test");
    projectIds.push(projectId);
    const pres = await createTestPresentation(projectId);
    const slide = await createTestSlide(pres.id);

    const element = await createTestElement(slide.id, "text");

    expect(element).toBeDefined();
    expect(element.type).toBe("text");
    expect(element.x).toBe(100);
    expect(element.y).toBe(100);
    expect(element.width).toBe(400);
    expect(element.height).toBe(200);
    expect(element.rotation).toBe(0);
    expect(element.zIndex).toBe(0);
    expect(element.locked).toBe(false);
    expect(element.visible).toBe(true);
    expect(element.content).toBe("");
    expect(element.styleJson).toBe("{}");
    expect(element.chartDataJson).toBeNull();
  });

  test("cascade delete: deleting a project removes its presentations", async () => {
    const projectId = await createTestProject("Cascade Project");
    // Don't push to projectIds since we delete manually
    const pres = await createTestPresentation(projectId, "Will Be Deleted");

    // Delete the project
    await db.delete(schema.projects).where(eq(schema.projects.id, projectId));

    // Presentation should be gone
    const remaining = await db
      .select()
      .from(schema.presentations)
      .where(eq(schema.presentations.id, pres.id));
    expect(remaining).toHaveLength(0);
  });

  test("cascade delete: deleting a presentation removes its slides and elements", async () => {
    const projectId = await createTestProject("Cascade Deep");
    projectIds.push(projectId);
    const pres = await createTestPresentation(projectId, "Deep Cascade");
    const slide = await createTestSlide(pres.id);
    const element = await createTestElement(slide.id, "shape");

    // Delete the presentation
    await db
      .delete(schema.presentations)
      .where(eq(schema.presentations.id, pres.id));

    // Slides should be gone
    const remainingSlides = await db
      .select()
      .from(schema.slides)
      .where(eq(schema.slides.id, slide.id));
    expect(remainingSlides).toHaveLength(0);

    // Elements should be gone
    const remainingElements = await db
      .select()
      .from(schema.elements)
      .where(eq(schema.elements.id, element.id));
    expect(remainingElements).toHaveLength(0);
  });
});
