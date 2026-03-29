import { Hono } from "hono";
import { db, schema } from "../db/client";
import { eq, asc } from "drizzle-orm";
import { newId } from "../lib/nanoid";

const app = new Hono();

// List elements for a slide, ordered by zIndex
app.get("/slides/:slideId/elements", async (c) => {
  const slideId = c.req.param("slideId");
  const rows = await db
    .select()
    .from(schema.elements)
    .where(eq(schema.elements.slideId, slideId))
    .orderBy(asc(schema.elements.zIndex));
  return c.json(rows);
});

// Create element for a slide
app.post("/slides/:slideId/elements", async (c) => {
  const slideId = c.req.param("slideId");
  const body = await c.req.json();
  const id = newId();
  const now = new Date().toISOString();
  await db.insert(schema.elements).values({
    id,
    slideId,
    type: body.type,
    x: body.x ?? 100,
    y: body.y ?? 100,
    width: body.width ?? 400,
    height: body.height ?? 200,
    rotation: body.rotation ?? 0,
    zIndex: body.zIndex ?? 0,
    locked: body.locked ?? false,
    visible: body.visible ?? true,
    content: body.content || "",
    styleJson: body.styleJson || "{}",
    chartDataJson: body.chartDataJson || null,
    createdAt: now,
    updatedAt: now,
  });
  const [element] = await db.select().from(schema.elements).where(eq(schema.elements.id, id));
  return c.json(element, 201);
});

// Get single element
app.get("/elements/:id", async (c) => {
  const id = c.req.param("id");
  const rows = await db.select().from(schema.elements).where(eq(schema.elements.id, id));
  if (rows.length === 0) return c.json({ error: "Not found" }, 404);
  return c.json(rows[0]);
});

// Update element
app.put("/elements/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await db
    .update(schema.elements)
    .set({ ...body, updatedAt: new Date().toISOString() })
    .where(eq(schema.elements.id, id));
  const [element] = await db.select().from(schema.elements).where(eq(schema.elements.id, id));
  return c.json(element);
});

// Delete element
app.delete("/elements/:id", async (c) => {
  const id = c.req.param("id");
  await db.delete(schema.elements).where(eq(schema.elements.id, id));
  return c.json({ success: true });
});

export default app;
