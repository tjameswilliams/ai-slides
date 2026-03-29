import { Hono } from "hono";
import { db, schema } from "../db/client";
import { eq, and, gte, ne, asc } from "drizzle-orm";
import { newId } from "../lib/nanoid";

const app = new Hono();

// List slides for a presentation, ordered by `order`
app.get("/presentations/:presentationId/slides", async (c) => {
  const presentationId = c.req.param("presentationId");
  const rows = await db
    .select()
    .from(schema.slides)
    .where(eq(schema.slides.presentationId, presentationId))
    .orderBy(asc(schema.slides.order));
  return c.json(rows);
});

// Create slide for a presentation
app.post("/presentations/:presentationId/slides", async (c) => {
  const presentationId = c.req.param("presentationId");
  const body = await c.req.json();
  const id = newId();
  const now = new Date().toISOString();
  await db.insert(schema.slides).values({
    id,
    presentationId,
    order: body.order ?? 0,
    backgroundColor: body.backgroundColor || "#ffffff",
    backgroundImage: body.backgroundImage || null,
    notesText: body.notesText || "",
    createdAt: now,
    updatedAt: now,
  });
  const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, id));
  return c.json(slide, 201);
});

// Get single slide
app.get("/slides/:id", async (c) => {
  const id = c.req.param("id");
  const rows = await db.select().from(schema.slides).where(eq(schema.slides.id, id));
  if (rows.length === 0) return c.json({ error: "Not found" }, 404);
  return c.json(rows[0]);
});

// Update slide
app.put("/slides/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await db
    .update(schema.slides)
    .set({ ...body, updatedAt: new Date().toISOString() })
    .where(eq(schema.slides.id, id));
  const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, id));
  return c.json(slide);
});

// Delete slide
app.delete("/slides/:id", async (c) => {
  const id = c.req.param("id");
  await db.delete(schema.slides).where(eq(schema.slides.id, id));
  return c.json({ success: true });
});

// Reorder slide - set new order and shift other slides
app.put("/slides/:id/reorder", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const newOrder = body.order;

  // Get the slide to find its presentation
  const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, id));
  if (!slide) return c.json({ error: "Not found" }, 404);

  const oldOrder = slide.order;

  if (newOrder === oldOrder) {
    return c.json(slide);
  }

  // Get all slides in the presentation
  const allSlides = await db
    .select()
    .from(schema.slides)
    .where(eq(schema.slides.presentationId, slide.presentationId))
    .orderBy(asc(schema.slides.order));

  const now = new Date().toISOString();

  // Shift slides between old and new positions
  for (const s of allSlides) {
    if (s.id === id) continue;
    let updatedOrder = s.order;
    if (newOrder < oldOrder) {
      // Moving up: shift slides in [newOrder, oldOrder) down by 1
      if (s.order >= newOrder && s.order < oldOrder) {
        updatedOrder = s.order + 1;
      }
    } else {
      // Moving down: shift slides in (oldOrder, newOrder] up by 1
      if (s.order > oldOrder && s.order <= newOrder) {
        updatedOrder = s.order - 1;
      }
    }
    if (updatedOrder !== s.order) {
      await db
        .update(schema.slides)
        .set({ order: updatedOrder, updatedAt: now })
        .where(eq(schema.slides.id, s.id));
    }
  }

  // Set the target slide's new order
  await db
    .update(schema.slides)
    .set({ order: newOrder, updatedAt: now })
    .where(eq(schema.slides.id, id));

  const [updated] = await db.select().from(schema.slides).where(eq(schema.slides.id, id));
  return c.json(updated);
});

export default app;
