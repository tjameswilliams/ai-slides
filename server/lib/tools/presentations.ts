import { db, schema } from "../../db/client";
import { eq } from "drizzle-orm";
import { newId } from "../nanoid";

export const presentationToolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "create_presentation",
      description: "Create a new presentation in the project.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Presentation title" },
          width: { type: "number", description: "Canvas width in pixels (default: 1920)" },
          height: { type: "number", description: "Canvas height in pixels (default: 1080)" },
          theme: { type: "string", description: "Theme name (default: 'default')" },
          description: { type: "string", description: "Presentation description (optional)" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_presentation",
      description: "Get presentation metadata by ID.",
      parameters: {
        type: "object",
        properties: {
          presentation_id: { type: "string", description: "Presentation ID" },
        },
        required: ["presentation_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_presentations",
      description: "List all presentations in the current project.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "update_presentation",
      description: "Update presentation metadata (title, description, width, height, theme).",
      parameters: {
        type: "object",
        properties: {
          presentation_id: { type: "string", description: "Presentation ID" },
          title: { type: "string", description: "New title (optional)" },
          description: { type: "string", description: "New description (optional)" },
          width: { type: "number", description: "New canvas width (optional)" },
          height: { type: "number", description: "New canvas height (optional)" },
          theme: { type: "string", description: "New theme (optional)" },
        },
        required: ["presentation_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "delete_presentation",
      description: "Delete a presentation and all its slides and elements.",
      parameters: {
        type: "object",
        properties: {
          presentation_id: { type: "string", description: "Presentation ID" },
        },
        required: ["presentation_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_presentation_status",
      description: "Get a full overview of presentations in the project: slide counts, total element counts, and structure summary.",
      parameters: {
        type: "object",
        properties: {
          project_id: { type: "string", description: "Project ID (uses current if omitted)" },
        },
      },
    },
  },
];

export async function executePresentationTool(
  name: string,
  args: Record<string, unknown>,
  projectId: string
): Promise<{ success: boolean; result: unknown }> {
  const now = new Date().toISOString();

  switch (name) {
    case "create_presentation": {
      const id = newId();
      await db.insert(schema.presentations).values({
        id,
        projectId,
        title: (args.title as string) || "Untitled Presentation",
        description: (args.description as string) || "",
        width: (args.width as number) || 1920,
        height: (args.height as number) || 1080,
        theme: (args.theme as string) || "default",
        createdAt: now,
        updatedAt: now,
      });
      const [pres] = await db.select().from(schema.presentations).where(eq(schema.presentations.id, id));
      return { success: true, result: { message: `Created presentation "${pres.title}"`, presentation: pres } };
    }

    case "get_presentation": {
      const [pres] = await db.select().from(schema.presentations).where(eq(schema.presentations.id, args.presentation_id as string));
      if (!pres) return { success: false, result: "Presentation not found" };
      return { success: true, result: { presentation: pres } };
    }

    case "list_presentations": {
      const presentations = await db.select().from(schema.presentations).where(eq(schema.presentations.projectId, projectId));
      return { success: true, result: { presentations } };
    }

    case "update_presentation": {
      const presId = args.presentation_id as string;
      const updates: Record<string, unknown> = { updatedAt: now };
      if (args.title !== undefined) updates.title = args.title;
      if (args.description !== undefined) updates.description = args.description;
      if (args.width !== undefined) updates.width = args.width;
      if (args.height !== undefined) updates.height = args.height;
      if (args.theme !== undefined) updates.theme = args.theme;
      await db.update(schema.presentations).set(updates).where(eq(schema.presentations.id, presId));
      const [pres] = await db.select().from(schema.presentations).where(eq(schema.presentations.id, presId));
      if (!pres) return { success: false, result: "Presentation not found" };
      return { success: true, result: { message: `Updated presentation "${pres.title}"`, presentation: pres } };
    }

    case "delete_presentation": {
      const delId = args.presentation_id as string;
      const [before] = await db.select().from(schema.presentations).where(eq(schema.presentations.id, delId));
      await db.delete(schema.presentations).where(eq(schema.presentations.id, delId));
      return { success: true, result: { message: `Deleted presentation "${before?.title}"` } };
    }

    case "get_presentation_status": {
      const pid = (args.project_id as string) || projectId;
      const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, pid));
      if (!project) return { success: false, result: "Project not found" };

      const presentations = await db.select().from(schema.presentations).where(eq(schema.presentations.projectId, pid));
      const allSlides = await db.select().from(schema.slides);
      const allElements = await db.select().from(schema.elements);

      const summary = presentations.map((pres) => {
        const slides = allSlides.filter((s) => s.presentationId === pres.id);
        const slideIds = new Set(slides.map((s) => s.id));
        const elements = allElements.filter((e) => slideIds.has(e.slideId));

        const elementsByType: Record<string, number> = {};
        for (const el of elements) {
          elementsByType[el.type] = (elementsByType[el.type] || 0) + 1;
        }

        return {
          id: pres.id,
          title: pres.title,
          slideCount: slides.length,
          elementCount: elements.length,
          elementsByType,
          theme: pres.theme,
          dimensions: `${pres.width}x${pres.height}`,
        };
      });

      return {
        success: true,
        result: {
          project: { id: project.id, name: project.name, description: project.description },
          stats: {
            presentationCount: presentations.length,
            totalSlides: allSlides.filter((s) => presentations.some((p) => p.id === s.presentationId)).length,
            totalElements: summary.reduce((sum, s) => sum + s.elementCount, 0),
          },
          presentations: summary,
        },
      };
    }

    default:
      return { success: false, result: `Unknown presentation tool: ${name}` };
  }
}
