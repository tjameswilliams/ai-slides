import { Hono } from "hono";
import { db, schema } from "../db/client";
import { eq } from "drizzle-orm";
import { exportToPptx } from "../lib/export/pptx";

const app = new Hono();

// Export presentation as PPTX
app.get("/presentations/:id/export/pptx", async (c) => {
  const id = c.req.param("id");

  const [presentation] = await db.select().from(schema.presentations)
    .where(eq(schema.presentations.id, id));
  if (!presentation) return c.json({ error: "Presentation not found" }, 404);

  const slides = await db.select().from(schema.slides)
    .where(eq(schema.slides.presentationId, id));
  slides.sort((a, b) => a.order - b.order);

  const slideData = await Promise.all(
    slides.map(async (slide) => {
      const elements = await db.select().from(schema.elements)
        .where(eq(schema.elements.slideId, slide.id));
      elements.sort((a, b) => a.zIndex - b.zIndex);
      return { slide, elements };
    })
  );

  const buffer = await exportToPptx(presentation, slideData);

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="${presentation.title.replace(/[^a-zA-Z0-9 ]/g, '')}.pptx"`,
    },
  });
});

// Export presentation metadata as JSON (useful for backup/import)
app.get("/presentations/:id/export/json", async (c) => {
  const id = c.req.param("id");

  const [presentation] = await db.select().from(schema.presentations)
    .where(eq(schema.presentations.id, id));
  if (!presentation) return c.json({ error: "Presentation not found" }, 404);

  const slides = await db.select().from(schema.slides)
    .where(eq(schema.slides.presentationId, id));
  slides.sort((a, b) => a.order - b.order);

  const slideData = await Promise.all(
    slides.map(async (slide) => {
      const elements = await db.select().from(schema.elements)
        .where(eq(schema.elements.slideId, slide.id));
      elements.sort((a, b) => a.zIndex - b.zIndex);
      return { ...slide, elements };
    })
  );

  return c.json({
    presentation,
    slides: slideData,
  });
});

export default app;
