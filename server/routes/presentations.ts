import { Hono } from "hono";
import { db, schema } from "../db/client";
import { eq } from "drizzle-orm";
import { newId } from "../lib/nanoid";

const app = new Hono();

// List presentations for a project
app.get("/projects/:projectId/presentations", async (c) => {
  const projectId = c.req.param("projectId");
  const rows = await db
    .select()
    .from(schema.presentations)
    .where(eq(schema.presentations.projectId, projectId));
  return c.json(rows);
});

// Create presentation for a project
app.post("/projects/:projectId/presentations", async (c) => {
  const projectId = c.req.param("projectId");
  const body = await c.req.json();
  const id = newId();
  const now = new Date().toISOString();
  await db.insert(schema.presentations).values({
    id,
    projectId,
    title: body.title || "Untitled Presentation",
    description: body.description || "",
    width: body.width || 1920,
    height: body.height || 1080,
    theme: body.theme || "default",
    createdAt: now,
    updatedAt: now,
  });
  const [presentation] = await db
    .select()
    .from(schema.presentations)
    .where(eq(schema.presentations.id, id));
  return c.json(presentation, 201);
});

// Get single presentation
app.get("/presentations/:id", async (c) => {
  const id = c.req.param("id");
  const rows = await db
    .select()
    .from(schema.presentations)
    .where(eq(schema.presentations.id, id));
  if (rows.length === 0) return c.json({ error: "Not found" }, 404);
  return c.json(rows[0]);
});

// Update presentation
app.put("/presentations/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await db
    .update(schema.presentations)
    .set({ ...body, updatedAt: new Date().toISOString() })
    .where(eq(schema.presentations.id, id));
  const [presentation] = await db
    .select()
    .from(schema.presentations)
    .where(eq(schema.presentations.id, id));
  return c.json(presentation);
});

// Get all elements for all slides in a presentation (for thumbnail previews)
app.get("/presentations/:id/all-elements", async (c) => {
  const id = c.req.param("id");
  const slides = await db.select({ id: schema.slides.id })
    .from(schema.slides)
    .where(eq(schema.slides.presentationId, id));
  const slideIds = slides.map((s) => s.id);
  if (slideIds.length === 0) return c.json({});

  const allElements = await db.select().from(schema.elements);
  const grouped: Record<string, typeof allElements> = {};
  for (const el of allElements) {
    if (slideIds.includes(el.slideId)) {
      if (!grouped[el.slideId]) grouped[el.slideId] = [];
      grouped[el.slideId].push(el);
    }
  }
  return c.json(grouped);
});

// Delete presentation
app.delete("/presentations/:id", async (c) => {
  const id = c.req.param("id");
  await db.delete(schema.presentations).where(eq(schema.presentations.id, id));
  return c.json({ success: true });
});

export default app;
