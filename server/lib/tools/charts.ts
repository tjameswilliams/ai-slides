import { db, schema } from "../../db/client";
import { eq } from "drizzle-orm";

export const chartToolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "set_chart_data",
      description: "Update chart labels and datasets for a chart element.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Chart element ID" },
          labels: {
            type: "array",
            items: { type: "string" },
            description: "Chart labels",
          },
          datasets: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                data: { type: "array", items: { type: "number" } },
                backgroundColor: { type: "string" },
                borderColor: { type: "string" },
              },
              required: ["label", "data"],
            },
            description: "Chart datasets",
          },
        },
        required: ["element_id", "labels", "datasets"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "set_chart_type",
      description: "Change the chart type of a chart element.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Chart element ID" },
          chart_type: {
            type: "string",
            enum: ["bar", "line", "pie", "area", "doughnut"],
            description: "New chart type",
          },
        },
        required: ["element_id", "chart_type"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "set_chart_options",
      description: "Update chart display options (legend, axis labels, colors, etc.).",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Chart element ID" },
          options: {
            type: "object",
            description: "Chart options (legend, axis, colors, title, etc.)",
          },
        },
        required: ["element_id", "options"],
      },
    },
  },
];

export async function executeChartTool(
  name: string,
  args: Record<string, unknown>,
  _projectId: string
): Promise<{ success: boolean; result: unknown }> {
  const now = new Date().toISOString();

  switch (name) {
    case "set_chart_data": {
      const elId = args.element_id as string;
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      if (!el) return { success: false, result: "Element not found" };
      if (el.type !== "chart") return { success: false, result: "Element is not a chart" };

      const existing = el.chartDataJson ? JSON.parse(el.chartDataJson) : {};
      const updated = {
        ...existing,
        labels: args.labels as string[],
        datasets: args.datasets as Array<{ label: string; data: number[]; backgroundColor?: string; borderColor?: string }>,
      };

      await db.update(schema.elements).set({ chartDataJson: JSON.stringify(updated), updatedAt: now }).where(eq(schema.elements.id, elId));
      const [result] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      return {
        success: true,
        result: {
          message: "Updated chart data",
          element: { ...result, chartDataJson: JSON.parse(result.chartDataJson || "{}") },
        },
      };
    }

    case "set_chart_type": {
      const elId = args.element_id as string;
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      if (!el) return { success: false, result: "Element not found" };
      if (el.type !== "chart") return { success: false, result: "Element is not a chart" };

      const existing = el.chartDataJson ? JSON.parse(el.chartDataJson) : {};
      const updated = { ...existing, chartType: args.chart_type as string };

      await db.update(schema.elements).set({
        content: args.chart_type as string,
        chartDataJson: JSON.stringify(updated),
        updatedAt: now,
      }).where(eq(schema.elements.id, elId));

      const [result] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      return {
        success: true,
        result: {
          message: `Changed chart type to ${args.chart_type}`,
          element: { ...result, chartDataJson: JSON.parse(result.chartDataJson || "{}") },
        },
      };
    }

    case "set_chart_options": {
      const elId = args.element_id as string;
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      if (!el) return { success: false, result: "Element not found" };
      if (el.type !== "chart") return { success: false, result: "Element is not a chart" };

      const existing = el.chartDataJson ? JSON.parse(el.chartDataJson) : {};
      const updated = {
        ...existing,
        options: { ...(existing.options || {}), ...(args.options as Record<string, unknown>) },
      };

      await db.update(schema.elements).set({ chartDataJson: JSON.stringify(updated), updatedAt: now }).where(eq(schema.elements.id, elId));
      const [result] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      return {
        success: true,
        result: {
          message: "Updated chart options",
          element: { ...result, chartDataJson: JSON.parse(result.chartDataJson || "{}") },
        },
      };
    }

    default:
      return { success: false, result: `Unknown chart tool: ${name}` };
  }
}
