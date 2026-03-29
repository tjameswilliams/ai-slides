import { generateImage, listModels, listProviders } from "../imageProviders";
import { newId } from "../nanoid";
import { resolve } from "path";
import { existsSync, mkdirSync } from "fs";
import { runtime } from "../../runtime";

export const imageToolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "generate_image",
      description:
        "Generate an image using the configured image provider (e.g., Nano Banana). " +
        "The image is automatically downloaded and stored locally. Returns a local URL " +
        "that can be used with add_image_element to insert it into a slide. " +
        "Use this for slide backgrounds, illustrations, icons, or any visual content.",
      parameters: {
        type: "object",
        properties: {
          prompt: {
            type: "string",
            description: "Text description of the image to generate. Be specific and descriptive.",
          },
          negative_prompt: {
            type: "string",
            description: "Things to avoid in the generated image (optional)",
          },
          width: {
            type: "number",
            description: "Image width in pixels (default: 1024)",
          },
          height: {
            type: "number",
            description: "Image height in pixels (default: 1024)",
          },
          model: {
            type: "string",
            description: "Model to use for generation (optional, uses configured default)",
          },
        },
        required: ["prompt"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_image_models",
      description: "List available image generation models from the configured provider.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_image_providers",
      description: "List all registered image generation providers.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
];

export async function executeImageTool(
  name: string,
  args: Record<string, unknown>
): Promise<{ success: boolean; result: unknown }> {
  switch (name) {
    case "generate_image": {
      const prompt = args.prompt as string;
      if (!prompt) {
        return { success: false, result: "Prompt is required" };
      }

      const result = await generateImage({
        prompt,
        negativePrompt: args.negative_prompt as string | undefined,
        width: args.width as number | undefined,
        height: args.height as number | undefined,
        model: args.model as string | undefined,
      });

      // Download each generated image locally
      const uploadsDir = resolve(runtime.getDataDir(), "uploads");
      if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });

      const localImages: Array<{ localUrl: string; width: number; height: number }> = [];

      for (const image of result.images) {
        try {
          const res = await fetch(image.url, {
            headers: {
              "User-Agent": "Mozilla/5.0",
            },
          });
          if (!res.ok) {
            return { success: false, result: `Failed to download generated image: HTTP ${res.status}` };
          }

          const contentType = res.headers.get("content-type") || "";
          let ext = "png";
          if (contentType.includes("jpeg") || contentType.includes("jpg")) ext = "jpg";
          else if (contentType.includes("webp")) ext = "webp";

          const filename = `${newId()}.${ext}`;
          const filepath = resolve(uploadsDir, filename);
          const arrayBuffer = await res.arrayBuffer();
          await runtime.writeFile(filepath, arrayBuffer);

          localImages.push({
            localUrl: `/api/uploads/${filename}`,
            width: image.width,
            height: image.height,
          });
        } catch (err) {
          return { success: false, result: `Failed to store generated image: ${(err as Error).message}` };
        }
      }

      const primary = localImages[0];
      return {
        success: true,
        result: {
          message: `Generated image from prompt: "${prompt}"`,
          localUrl: primary.localUrl,
          width: primary.width,
          height: primary.height,
          allImages: localImages,
          provider: result.provider,
          model: result.model,
          usage: `Use add_image_element with content="${primary.localUrl}" to insert this image into a slide.`,
        },
      };
    }

    case "list_image_models": {
      const { provider, models } = await listModels();
      return {
        success: true,
        result: { provider, models },
      };
    }

    case "list_image_providers": {
      const providers = listProviders();
      return {
        success: true,
        result: { providers },
      };
    }

    default:
      return { success: false, result: `Unknown image tool: ${name}` };
  }
}
