import { db, schema } from "../../db/client";
import { eq } from "drizzle-orm";
import { newId } from "../nanoid";

export const elementToolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "add_text_element",
      description: "Add a text box element to a slide.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
          content: { type: "string", description: "Text content" },
          x: { type: "number", description: "X position" },
          y: { type: "number", description: "Y position" },
          width: { type: "number", description: "Width in pixels" },
          height: { type: "number", description: "Height in pixels" },
          style_json: {
            type: "object",
            description: "Style properties (font, color, fontSize, fontWeight, textAlign, lineHeight, etc.)",
          },
        },
        required: ["slide_id", "content", "x", "y", "width", "height"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_image_element",
      description: "Add an image element to a slide.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
          content: { type: "string", description: "Image URL or path" },
          x: { type: "number", description: "X position" },
          y: { type: "number", description: "Y position" },
          width: { type: "number", description: "Width in pixels" },
          height: { type: "number", description: "Height in pixels" },
        },
        required: ["slide_id", "content", "x", "y", "width", "height"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_shape_element",
      description: "Add a shape element to a slide.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
          shape_type: {
            type: "string",
            enum: ["rectangle", "circle", "triangle", "arrow", "star", "line"],
            description: "Shape type",
          },
          x: { type: "number", description: "X position" },
          y: { type: "number", description: "Y position" },
          width: { type: "number", description: "Width in pixels" },
          height: { type: "number", description: "Height in pixels" },
          style_json: {
            type: "object",
            description: "Style properties (fill, stroke, strokeWidth, opacity, etc.)",
          },
        },
        required: ["slide_id", "shape_type", "x", "y", "width", "height"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_chart_element",
      description: "Add a chart element to a slide.",
      parameters: {
        type: "object",
        properties: {
          slide_id: { type: "string", description: "Slide ID" },
          chart_type: {
            type: "string",
            enum: ["bar", "line", "pie", "area", "doughnut"],
            description: "Chart type",
          },
          labels: {
            type: "array",
            items: { type: "string" },
            description: "Chart labels (x-axis or segment labels)",
          },
          datasets: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                data: { type: "array", items: { type: "number" } },
                backgroundColor: { type: "string", description: "Fill color or array of colors" },
                borderColor: { type: "string", description: "Border color" },
              },
              required: ["label", "data"],
            },
            description: "Chart datasets",
          },
          x: { type: "number", description: "X position" },
          y: { type: "number", description: "Y position" },
          width: { type: "number", description: "Width in pixels" },
          height: { type: "number", description: "Height in pixels" },
        },
        required: ["slide_id", "chart_type", "labels", "datasets", "x", "y", "width", "height"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "update_element",
      description: "Update any property of an element.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Element ID" },
          content: { type: "string", description: "New content (optional)" },
          x: { type: "number", description: "New X position (optional)" },
          y: { type: "number", description: "New Y position (optional)" },
          width: { type: "number", description: "New width (optional)" },
          height: { type: "number", description: "New height (optional)" },
          rotation: { type: "number", description: "New rotation in degrees (optional)" },
          style_json: { type: "object", description: "New style properties - replaces existing (optional)" },
          chart_data_json: { type: "object", description: "New chart data (optional)" },
          visible: { type: "boolean", description: "Visibility (optional)" },
          locked: { type: "boolean", description: "Lock state (optional)" },
          z_index: { type: "number", description: "New z-index (optional)" },
        },
        required: ["element_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "delete_element",
      description: "Remove an element from a slide.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Element ID" },
        },
        required: ["element_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_element",
      description: "Get an element's details.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Element ID" },
        },
        required: ["element_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_slide_elements",
      description: "List all elements on a slide.",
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
      name: "set_element_style",
      description: "Update style properties of an element. Merges into existing style_json rather than replacing.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Element ID" },
          style: { type: "object", description: "Style properties to merge (font, color, fontSize, fill, stroke, etc.)" },
        },
        required: ["element_id", "style"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "set_element_position",
      description: "Move or resize an element.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Element ID" },
          x: { type: "number", description: "New X position (optional)" },
          y: { type: "number", description: "New Y position (optional)" },
          width: { type: "number", description: "New width (optional)" },
          height: { type: "number", description: "New height (optional)" },
          rotation: { type: "number", description: "New rotation in degrees (optional)" },
        },
        required: ["element_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "set_element_z_order",
      description: "Change the z-index of an element. Use 'bring_front' or 'send_back' for relative positioning, or a specific numeric value.",
      parameters: {
        type: "object",
        properties: {
          element_id: { type: "string", description: "Element ID" },
          action: {
            type: "string",
            enum: ["bring_front", "send_back"],
            description: "Relative z-order action (optional, use instead of z_index)",
          },
          z_index: { type: "number", description: "Specific z-index value (optional, use instead of action)" },
        },
        required: ["element_id"],
      },
    },
  },
];

function getNextZIndex(elements: Array<{ zIndex: number }>): number {
  if (elements.length === 0) return 0;
  return Math.max(...elements.map((e) => e.zIndex)) + 1;
}

export async function executeElementTool(
  name: string,
  args: Record<string, unknown>,
  _projectId: string
): Promise<{ success: boolean; result: unknown }> {
  const now = new Date().toISOString();

  switch (name) {
    case "add_text_element": {
      const slideId = args.slide_id as string;
      const existing = await db.select().from(schema.elements).where(eq(schema.elements.slideId, slideId));
      const id = newId();
      await db.insert(schema.elements).values({
        id,
        slideId,
        type: "text",
        x: args.x as number,
        y: args.y as number,
        width: args.width as number,
        height: args.height as number,
        rotation: 0,
        zIndex: getNextZIndex(existing),
        locked: false,
        visible: true,
        content: (args.content as string) || "",
        styleJson: args.style_json ? JSON.stringify(args.style_json) : "{}",
        createdAt: now,
        updatedAt: now,
      });
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, id));
      return { success: true, result: { message: "Added text element", element: { ...el, styleJson: JSON.parse(el.styleJson || "{}") } } };
    }

    case "add_image_element": {
      const slideId = args.slide_id as string;
      const existing = await db.select().from(schema.elements).where(eq(schema.elements.slideId, slideId));
      const id = newId();
      await db.insert(schema.elements).values({
        id,
        slideId,
        type: "image",
        x: args.x as number,
        y: args.y as number,
        width: args.width as number,
        height: args.height as number,
        rotation: 0,
        zIndex: getNextZIndex(existing),
        locked: false,
        visible: true,
        content: (args.content as string) || "",
        styleJson: "{}",
        createdAt: now,
        updatedAt: now,
      });
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, id));
      return { success: true, result: { message: "Added image element", element: el } };
    }

    case "add_shape_element": {
      const slideId = args.slide_id as string;
      const existing = await db.select().from(schema.elements).where(eq(schema.elements.slideId, slideId));
      const id = newId();
      await db.insert(schema.elements).values({
        id,
        slideId,
        type: "shape",
        x: args.x as number,
        y: args.y as number,
        width: args.width as number,
        height: args.height as number,
        rotation: 0,
        zIndex: getNextZIndex(existing),
        locked: false,
        visible: true,
        content: (args.shape_type as string) || "rectangle",
        styleJson: args.style_json ? JSON.stringify(args.style_json) : "{}",
        createdAt: now,
        updatedAt: now,
      });
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, id));
      return { success: true, result: { message: `Added ${args.shape_type} shape`, element: { ...el, styleJson: JSON.parse(el.styleJson || "{}") } } };
    }

    case "add_chart_element": {
      const slideId = args.slide_id as string;
      const existing = await db.select().from(schema.elements).where(eq(schema.elements.slideId, slideId));
      const chartData = {
        chartType: args.chart_type as string,
        labels: args.labels as string[],
        datasets: args.datasets as Array<{ label: string; data: number[]; backgroundColor?: string; borderColor?: string }>,
        options: {},
      };
      const id = newId();
      await db.insert(schema.elements).values({
        id,
        slideId,
        type: "chart",
        x: args.x as number,
        y: args.y as number,
        width: args.width as number,
        height: args.height as number,
        rotation: 0,
        zIndex: getNextZIndex(existing),
        locked: false,
        visible: true,
        content: args.chart_type as string,
        styleJson: "{}",
        chartDataJson: JSON.stringify(chartData),
        createdAt: now,
        updatedAt: now,
      });
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, id));
      return {
        success: true,
        result: {
          message: `Added ${args.chart_type} chart`,
          element: { ...el, chartDataJson: JSON.parse(el.chartDataJson || "{}") },
        },
      };
    }

    case "update_element": {
      const elId = args.element_id as string;
      const updates: Record<string, unknown> = { updatedAt: now };
      if (args.content !== undefined) updates.content = args.content;
      if (args.x !== undefined) updates.x = args.x;
      if (args.y !== undefined) updates.y = args.y;
      if (args.width !== undefined) updates.width = args.width;
      if (args.height !== undefined) updates.height = args.height;
      if (args.rotation !== undefined) updates.rotation = args.rotation;
      if (args.style_json !== undefined) updates.styleJson = JSON.stringify(args.style_json);
      if (args.chart_data_json !== undefined) updates.chartDataJson = JSON.stringify(args.chart_data_json);
      if (args.visible !== undefined) updates.visible = args.visible;
      if (args.locked !== undefined) updates.locked = args.locked;
      if (args.z_index !== undefined) updates.zIndex = args.z_index;
      await db.update(schema.elements).set(updates).where(eq(schema.elements.id, elId));
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      if (!el) return { success: false, result: "Element not found" };
      return {
        success: true,
        result: {
          message: "Updated element",
          element: {
            ...el,
            styleJson: JSON.parse(el.styleJson || "{}"),
            chartDataJson: el.chartDataJson ? JSON.parse(el.chartDataJson) : null,
          },
        },
      };
    }

    case "delete_element": {
      const delId = args.element_id as string;
      await db.delete(schema.elements).where(eq(schema.elements.id, delId));
      return { success: true, result: { message: "Element deleted" } };
    }

    case "get_element": {
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, args.element_id as string));
      if (!el) return { success: false, result: "Element not found" };
      return {
        success: true,
        result: {
          element: {
            ...el,
            styleJson: JSON.parse(el.styleJson || "{}"),
            chartDataJson: el.chartDataJson ? JSON.parse(el.chartDataJson) : null,
          },
        },
      };
    }

    case "list_slide_elements": {
      const elements = await db.select().from(schema.elements).where(eq(schema.elements.slideId, args.slide_id as string));
      const parsed = elements.map((el) => ({
        ...el,
        styleJson: JSON.parse(el.styleJson || "{}"),
        chartDataJson: el.chartDataJson ? JSON.parse(el.chartDataJson) : null,
      }));
      return { success: true, result: { elements: parsed } };
    }

    case "set_element_style": {
      const elId = args.element_id as string;
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      if (!el) return { success: false, result: "Element not found" };

      const existingStyle = JSON.parse(el.styleJson || "{}");
      const newStyle = { ...existingStyle, ...(args.style as Record<string, unknown>) };

      await db.update(schema.elements).set({ styleJson: JSON.stringify(newStyle), updatedAt: now }).where(eq(schema.elements.id, elId));
      const [updated] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      return {
        success: true,
        result: {
          message: "Updated element style",
          element: { ...updated, styleJson: JSON.parse(updated.styleJson || "{}") },
        },
      };
    }

    case "set_element_position": {
      const elId = args.element_id as string;
      const updates: Record<string, unknown> = { updatedAt: now };
      if (args.x !== undefined) updates.x = args.x;
      if (args.y !== undefined) updates.y = args.y;
      if (args.width !== undefined) updates.width = args.width;
      if (args.height !== undefined) updates.height = args.height;
      if (args.rotation !== undefined) updates.rotation = args.rotation;
      await db.update(schema.elements).set(updates).where(eq(schema.elements.id, elId));
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      if (!el) return { success: false, result: "Element not found" };
      return { success: true, result: { message: "Updated element position", element: el } };
    }

    case "set_element_z_order": {
      const elId = args.element_id as string;
      const [el] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      if (!el) return { success: false, result: "Element not found" };

      let newZIndex: number;

      if (args.action === "bring_front") {
        const siblings = await db.select().from(schema.elements).where(eq(schema.elements.slideId, el.slideId));
        newZIndex = Math.max(...siblings.map((s) => s.zIndex)) + 1;
      } else if (args.action === "send_back") {
        const siblings = await db.select().from(schema.elements).where(eq(schema.elements.slideId, el.slideId));
        newZIndex = Math.min(...siblings.map((s) => s.zIndex)) - 1;
      } else if (args.z_index !== undefined) {
        newZIndex = args.z_index as number;
      } else {
        return { success: false, result: "Provide either action (bring_front/send_back) or z_index" };
      }

      await db.update(schema.elements).set({ zIndex: newZIndex, updatedAt: now }).where(eq(schema.elements.id, elId));
      const [updated] = await db.select().from(schema.elements).where(eq(schema.elements.id, elId));
      return { success: true, result: { message: `Set z-index to ${newZIndex}`, element: updated } };
    }

    default:
      return { success: false, result: `Unknown element tool: ${name}` };
  }
}
