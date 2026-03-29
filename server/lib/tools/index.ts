import { executePresentationTool, presentationToolDefinitions } from "./presentations";
import { executeSlideTool, slideToolDefinitions } from "./slides";
import { executeElementTool, elementToolDefinitions } from "./elements";
import { executeChartTool, chartToolDefinitions } from "./charts";
import { executeSearchTool, searchToolDefinitions } from "./search";
import { executeQueryTool, queryToolDefinitions } from "./query";
import { executeWebTool, webToolDefinitions } from "./web";
import { executeImageTool, imageToolDefinitions } from "./images";

export function getToolDefinitions() {
  return [
    ...presentationToolDefinitions,
    ...slideToolDefinitions,
    ...elementToolDefinitions,
    ...chartToolDefinitions,
    ...searchToolDefinitions,
    ...queryToolDefinitions,
    ...webToolDefinitions,
    ...imageToolDefinitions,
  ];
}

export function getToolNames(): string[] {
  return getToolDefinitions().map((t) => t.function.name);
}

export async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  projectId: string
): Promise<{ success: boolean; result: unknown }> {
  try {
    // Inject projectId if not provided
    if (!args.project_id) args.project_id = projectId;

    // Route to appropriate handler
    const presentationTools = presentationToolDefinitions.map((t) => t.function.name);
    const slideTools = slideToolDefinitions.map((t) => t.function.name);
    const elementTools = elementToolDefinitions.map((t) => t.function.name);
    const chartTools = chartToolDefinitions.map((t) => t.function.name);
    const searchTools = searchToolDefinitions.map((t) => t.function.name);
    const queryTools = queryToolDefinitions.map((t) => t.function.name);
    const webTools = webToolDefinitions.map((t) => t.function.name);

    if (presentationTools.includes(name)) {
      return await executePresentationTool(name, args, projectId);
    }
    if (slideTools.includes(name)) {
      return await executeSlideTool(name, args, projectId);
    }
    if (elementTools.includes(name)) {
      return await executeElementTool(name, args, projectId);
    }
    if (chartTools.includes(name)) {
      return await executeChartTool(name, args, projectId);
    }
    if (searchTools.includes(name)) {
      return await executeSearchTool(name, args, projectId);
    }
    if (queryTools.includes(name)) {
      return await executeQueryTool(name, args, projectId);
    }
    if (webTools.includes(name)) {
      return await executeWebTool(name, args);
    }

    const imageTools = imageToolDefinitions.map((t) => t.function.name);
    if (imageTools.includes(name)) {
      return await executeImageTool(name, args);
    }

    return { success: false, result: `Unknown tool: ${name}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, result: `Tool error: ${message}` };
  }
}
