import { db, schema } from "../db/client";
import { eq } from "drizzle-orm";
import { newId } from "../lib/nanoid";

export { db, schema, eq, newId };

export async function createTestProject(name = "Test Project"): Promise<string> {
  const id = newId();
  const now = new Date().toISOString();
  await db.insert(schema.projects).values({ id, name, createdAt: now, updatedAt: now });
  return id;
}

export async function createTestPresentation(
  projectId: string,
  title = "Test Presentation"
) {
  const id = newId();
  const now = new Date().toISOString();
  await db.insert(schema.presentations).values({
    id,
    projectId,
    title,
    description: "",
    width: 1920,
    height: 1080,
    theme: "default",
    createdAt: now,
    updatedAt: now,
  });
  const [row] = await db
    .select()
    .from(schema.presentations)
    .where(eq(schema.presentations.id, id));
  return row;
}

export async function createTestSlide(presentationId: string, order = 0) {
  const id = newId();
  const now = new Date().toISOString();
  await db.insert(schema.slides).values({
    id,
    presentationId,
    order,
    backgroundColor: "#ffffff",
    backgroundImage: null,
    notesText: "",
    createdAt: now,
    updatedAt: now,
  });
  const [row] = await db
    .select()
    .from(schema.slides)
    .where(eq(schema.slides.id, id));
  return row;
}

export async function createTestElement(
  slideId: string,
  type = "text",
  overrides: Record<string, unknown> = {}
) {
  const id = newId();
  const now = new Date().toISOString();
  await db.insert(schema.elements).values({
    id,
    slideId,
    type,
    x: 100,
    y: 100,
    width: 400,
    height: 200,
    rotation: 0,
    zIndex: 0,
    locked: false,
    visible: true,
    content: "",
    styleJson: "{}",
    chartDataJson: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  const [row] = await db
    .select()
    .from(schema.elements)
    .where(eq(schema.elements.id, id));
  return row;
}

export async function cleanupProject(projectId: string) {
  // Cascade deletes will handle presentations -> slides -> elements
  await db.delete(schema.projects).where(eq(schema.projects.id, projectId));
}
