import { db, schema } from "../../db/client";
import { eq } from "drizzle-orm";
import { sqlite } from "../../db/client";

export const queryToolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "query_database",
      description: "Execute a read-only SQL query against the database. Use this for complex queries that the other tools don't cover. Tables: projects, presentations, slides, elements, presentation_embeddings, chat_messages, settings, events.",
      parameters: {
        type: "object",
        properties: {
          sql: { type: "string", description: "SQL query (SELECT only)" },
        },
        required: ["sql"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_project_status",
      description: "Get an overview of the current project: presentations, slide counts, element counts, and structure summary.",
      parameters: {
        type: "object",
        properties: {
          project_id: { type: "string", description: "Project ID (uses current if omitted)" },
        },
      },
    },
  },
];

export async function executeQueryTool(
  name: string,
  args: Record<string, unknown>,
  projectId: string
): Promise<{ success: boolean; result: unknown }> {
  switch (name) {
    case "query_database": {
      const sql = (args.sql as string).trim();
      if (!sql.toLowerCase().startsWith("select")) {
        return { success: false, result: "Only SELECT queries are allowed" };
      }
      try {
        const rows = sqlite.query(sql).all();
        return { success: true, result: { rows, count: (rows as any[]).length } };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { success: false, result: `SQL error: ${message}` };
      }
    }

    case "get_project_status": {
      const pid = (args.project_id as string) || projectId;
      const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, pid));
      if (!project) return { success: false, result: "Project not found" };

      const presentations = await db.select().from(schema.presentations).where(eq(schema.presentations.projectId, pid));

      const summary = [];
      let totalSlides = 0;
      let totalElements = 0;

      for (const pres of presentations) {
        const slides = await db.select().from(schema.slides).where(eq(schema.slides.presentationId, pres.id));
        let elementCount = 0;
        const elementsByType: Record<string, number> = {};

        for (const slide of slides) {
          const elements = await db.select().from(schema.elements).where(eq(schema.elements.slideId, slide.id));
          elementCount += elements.length;
          for (const el of elements) {
            elementsByType[el.type] = (elementsByType[el.type] || 0) + 1;
          }
        }

        totalSlides += slides.length;
        totalElements += elementCount;

        summary.push({
          id: pres.id,
          title: pres.title,
          slideCount: slides.length,
          elementCount,
          elementsByType,
          theme: pres.theme,
          dimensions: `${pres.width}x${pres.height}`,
        });
      }

      return {
        success: true,
        result: {
          project: { id: project.id, name: project.name, description: project.description },
          stats: {
            presentationCount: presentations.length,
            totalSlides,
            totalElements,
          },
          presentations: summary,
        },
      };
    }

    default:
      return { success: false, result: `Unknown query tool: ${name}` };
  }
}
