import { db, schema } from "../../db/client";
import { eq } from "drizzle-orm";
import { newId } from "../nanoid";

export const slideToolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "create_slide",
      description: "Add a new slide to a presentation. Auto-creates at the end if no order specified.",
      parameters: {
        type: "object",
        properties: {
          presentation_id: { type: "string", description: "Presentation ID" },
          order: { type: "number", description: "Position in slide order (optional, appends at end if omitted)" },
          background_color: { type: "string", description: "Background color hex (default: '#ffffff')" },
        },
        required: ["presentation_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_slide",
      description: "Get a slide and all its elements.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
        },
        required: ["slide_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "delete_slide",
      description: "Delete a slide and all its elements.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
        },
        required: ["slide_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "reorder_slide",
      description: "Move a slide to a new position in the presentation.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
          new_order: { type: "number", description: "New position (0-based)" },
        },
        required: ["slide_id", "new_order"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "set_slide_background",
      description: "Set the background color or background image of a slide.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
          background_color: { type: "string", description: "Background color hex (optional)" },
          background_image: { type: "string", description: "Background image URL (optional)" },
        },
        required: ["slide_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "duplicate_slide",
      description: "Clone a slide with all its elements, creating new IDs for everything.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID to duplicate" },
        },
        required: ["slide_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "set_slide_notes",
      description: "Set speaker notes text for a slide.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
          notes: { type: "string", description: "Speaker notes text" },
        },
        required: ["slide_id", "notes"],
      },
    },
  },
];

export async function executeSlideTool(
  name: string,
  args: Record<string, unknown>,
  _projectId: string
): Promise<{ success: boolean; result: unknown }> {
  const now = new Date().toISOString();

  switch (name) {
    case "create_slide": {
      const presentationId = args.presentation_id as string;
      let order = args.order as number | undefined;

      if (order === undefined || order === null) {
        // Find the max order and append
        const existing = await db.select().from(schema.slides).where(eq(schema.slides.presentationId, presentationId));
        order = existing.length > 0 ? Math.max(...existing.map((s) => s.order)) + 1 : 0;
      }

      const id = newId();
      await db.insert(schema.slides).values({
        id,
        presentationId,
        order,
        backgroundColor: (args.background_color as string) || "#ffffff",
        notesText: "",
        createdAt: now,
        updatedAt: now,
      });
      const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, id));
      return { success: true, result: { message: `Created slide at position ${order}`, slide } };
    }

    case "get_slide": {
      const slideId = args.slide_id as string;
      const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, slideId));
      if (!slide) return { success: false, result: "Slide not found" };

      const elements = await db.select().from(schema.elements).where(eq(schema.elements.slideId, slideId));

      // Parse JSON fields for elements
      const parsedElements = elements.map((el) => ({
        ...el,
        styleJson: el.styleJson ? JSON.parse(el.styleJson) : {},
        chartDataJson: el.chartDataJson ? JSON.parse(el.chartDataJson) : null,
      }));

      return { success: true, result: { slide, elements: parsedElements } };
    }

    case "delete_slide": {
      const delId = args.slide_id as string;
      const [before] = await db.select().from(schema.slides).where(eq(schema.slides.id, delId));
      await db.delete(schema.slides).where(eq(schema.slides.id, delId));
      return { success: true, result: { message: `Deleted slide (was at position ${before?.order})` } };
    }

    case "reorder_slide": {
      const slideId = args.slide_id as string;
      const newOrder = args.new_order as number;
      const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, slideId));
      if (!slide) return { success: false, result: "Slide not found" };

      const siblings = await db.select().from(schema.slides).where(eq(schema.slides.presentationId, slide.presentationId));
      const sorted = siblings.filter((s) => s.id !== slideId).sort((a, b) => a.order - b.order);

      // Insert at new position
      sorted.splice(newOrder, 0, slide);

      // Update all orders
      for (let i = 0; i < sorted.length; i++) {
        await db.update(schema.slides).set({ order: i, updatedAt: now }).where(eq(schema.slides.id, sorted[i].id));
      }

      return { success: true, result: { message: `Moved slide to position ${newOrder}` } };
    }

    case "set_slide_background": {
      const slideId = args.slide_id as string;
      const updates: Record<string, unknown> = { updatedAt: now };
      if (args.background_color !== undefined) updates.backgroundColor = args.background_color;
      if (args.background_image !== undefined) updates.backgroundImage = args.background_image;
      await db.update(schema.slides).set(updates).where(eq(schema.slides.id, slideId));
      const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, slideId));
      if (!slide) return { success: false, result: "Slide not found" };
      return { success: true, result: { message: "Updated slide background", slide } };
    }

    case "duplicate_slide": {
      const sourceId = args.slide_id as string;
      const [source] = await db.select().from(schema.slides).where(eq(schema.slides.id, sourceId));
      if (!source) return { success: false, result: "Slide not found" };

      // Find next order position
      const siblings = await db.select().from(schema.slides).where(eq(schema.slides.presentationId, source.presentationId));
      const newOrder = Math.max(...siblings.map((s) => s.order)) + 1;

      // Clone slide
      const newSlideId = newId();
      await db.insert(schema.slides).values({
        id: newSlideId,
        presentationId: source.presentationId,
        order: newOrder,
        backgroundColor: source.backgroundColor,
        backgroundImage: source.backgroundImage,
        notesText: source.notesText,
        createdAt: now,
        updatedAt: now,
      });

      // Clone elements
      const sourceElements = await db.select().from(schema.elements).where(eq(schema.elements.slideId, sourceId));
      for (const el of sourceElements) {
        await db.insert(schema.elements).values({
          id: newId(),
          slideId: newSlideId,
          type: el.type,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
          rotation: el.rotation,
          zIndex: el.zIndex,
          locked: el.locked,
          visible: el.visible,
          content: el.content,
          styleJson: el.styleJson,
          chartDataJson: el.chartDataJson,
          createdAt: now,
          updatedAt: now,
        });
      }

      const [newSlide] = await db.select().from(schema.slides).where(eq(schema.slides.id, newSlideId));
      return {
        success: true,
        result: {
          message: `Duplicated slide with ${sourceElements.length} elements`,
          slide: newSlide,
          elementCount: sourceElements.length,
        },
      };
    }

    case "set_slide_notes": {
      const slideId = args.slide_id as string;
      await db.update(schema.slides).set({ notesText: args.notes as string, updatedAt: now }).where(eq(schema.slides.id, slideId));
      const [slide] = await db.select().from(schema.slides).where(eq(schema.slides.id, slideId));
      if (!slide) return { success: false, result: "Slide not found" };
      return { success: true, result: { message: "Updated slide notes", slide } };
    }

    default:
      return { success: false, result: `Unknown slide tool: ${name}` };
  }
}
