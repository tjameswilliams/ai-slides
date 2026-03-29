import type { ImageProvider, ImageGenerationRequest, ImageGenerationResult } from "./types";
import { db, schema } from "../../db/client";

async function getConfig(): Promise<{ apiUrl: string; model: string }> {
  const rows = await db.select().from(schema.settings);
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return {
    apiUrl: map.nanoBananaApiUrl || "http://localhost:8000",
    model: map.nanoBananaModel || "black-forest-labs/FLUX.1-schnell",
  };
}

export const nanoBananaProvider: ImageProvider = {
  name: "nano-banana",
  displayName: "Nano Banana",

  async generate(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    const config = await getConfig();
    const model = request.model || config.model;

    const res = await fetch(`${config.apiUrl}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: request.prompt,
        negative_prompt: request.negativePrompt || "",
        width: request.width || 1024,
        height: request.height || 1024,
        model,
        num_images: request.numImages || 1,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Nano Banana error ${res.status}: ${text}`);
    }

    const data = await res.json();

    // Nano Banana returns { images: [{ url, width, height }] } or { image_url: "..." }
    let images: Array<{ url: string; width: number; height: number }>;

    if (data.images && Array.isArray(data.images)) {
      images = data.images.map((img: any) => ({
        url: img.url || img.image_url,
        width: img.width || request.width || 1024,
        height: img.height || request.height || 1024,
      }));
    } else if (data.image_url) {
      images = [{
        url: data.image_url,
        width: request.width || 1024,
        height: request.height || 1024,
      }];
    } else if (data.url) {
      images = [{
        url: data.url,
        width: request.width || 1024,
        height: request.height || 1024,
      }];
    } else {
      throw new Error("Unexpected response format from Nano Banana");
    }

    return { images, model, provider: "nano-banana" };
  },

  async listModels(): Promise<string[]> {
    const config = await getConfig();
    try {
      const res = await fetch(`${config.apiUrl}/models`);
      if (!res.ok) return [config.model];
      const data = await res.json();
      if (Array.isArray(data)) return data.map((m: any) => m.id || m.name || m);
      if (data.models && Array.isArray(data.models)) return data.models.map((m: any) => m.id || m.name || m);
      return [config.model];
    } catch {
      return [config.model];
    }
  },
};
