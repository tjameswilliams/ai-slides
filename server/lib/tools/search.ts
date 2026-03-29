import { db, schema } from "../../db/client";
import { eq } from "drizzle-orm";

export const searchToolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "search_presentations",
      description: "Text search across all presentation text content in the current project. Searches element content fields.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Text to search for" },
          presentation_id: { type: "string", description: "Limit search to a specific presentation (optional)" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "search_presentations_semantic",
      description: "Semantic search across presentation content using vector embeddings. Falls back to text search if embeddings are not configured.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Natural language search query" },
          top_k: { type: "number", description: "Number of results to return (default: 10)" },
        },
        required: ["query"],
      },
    },
  },
];

export async function executeSearchTool(
  name: string,
  args: Record<string, unknown>,
  projectId: string
): Promise<{ success: boolean; result: unknown }> {
  switch (name) {
    case "search_presentations": {
      const query = (args.query as string).toLowerCase();
      const presentationFilter = args.presentation_id as string | undefined;

      // Get presentations in project
      let presentations = await db.select().from(schema.presentations).where(eq(schema.presentations.projectId, projectId));
      if (presentationFilter) {
        presentations = presentations.filter((p) => p.id === presentationFilter);
      }

      const results: Array<{
        presentationId: string;
        presentationTitle: string;
        slideId: string;
        slideOrder: number;
        elementId: string;
        elementType: string;
        snippet: string;
      }> = [];

      for (const pres of presentations) {
        const slides = await db.select().from(schema.slides).where(eq(schema.slides.presentationId, pres.id));

        for (const slide of slides) {
          const elements = await db.select().from(schema.elements).where(eq(schema.elements.slideId, slide.id));

          for (const el of elements) {
            const content = (el.content || "").toLowerCase();
            if (content.includes(query)) {
              results.push({
                presentationId: pres.id,
                presentationTitle: pres.title,
                slideId: slide.id,
                slideOrder: slide.order,
                elementId: el.id,
                elementType: el.type,
                snippet: (el.content || "").slice(0, 200),
              });
            }
          }
        }
      }

      return {
        success: true,
        result: {
          query: args.query,
          totalMatches: results.length,
          results: results.slice(0, 50),
        },
      };
    }

    case "search_presentations_semantic": {
      // Semantic search - delegates to embeddings module when available
      try {
        const { searchPresentationsSemantic } = await import("../embeddings");
        const results = await searchPresentationsSemantic(
          projectId,
          args.query as string,
          { topK: (args.top_k as number) || 10 }
        );
        return { success: true, result: { query: args.query, results } };
      } catch {
        // Embeddings not configured — fall back to text search
        return executeSearchTool("search_presentations", args, projectId);
      }
    }

    default:
      return { success: false, result: `Unknown search tool: ${name}` };
  }
}
