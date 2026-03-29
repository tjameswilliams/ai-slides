import type { ImageProvider, ImageGenerationRequest, ImageGenerationResult } from "./types";
import { nanoBananaProvider } from "./nanoBanana";
import { db, schema } from "../../db/client";

const providers = new Map<string, ImageProvider>();

// Register built-in providers
providers.set(nanoBananaProvider.name, nanoBananaProvider);

export function registerProvider(provider: ImageProvider): void {
  providers.set(provider.name, provider);
}

export function getProvider(name: string): ImageProvider | undefined {
  return providers.get(name);
}

export function listProviders(): Array<{ name: string; displayName: string }> {
  return Array.from(providers.values()).map((p) => ({
    name: p.name,
    displayName: p.displayName,
  }));
}

async function getActiveProviderName(): Promise<string> {
  const rows = await db.select().from(schema.settings);
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return map.imageProvider || "nano-banana";
}

export async function generateImage(
  request: ImageGenerationRequest
): Promise<ImageGenerationResult> {
  const providerName = await getActiveProviderName();
  const provider = providers.get(providerName);
  if (!provider) {
    throw new Error(
      `Image provider "${providerName}" not found. Available: ${Array.from(providers.keys()).join(", ")}`
    );
  }
  return provider.generate(request);
}

export async function listModels(): Promise<{ provider: string; models: string[] }> {
  const providerName = await getActiveProviderName();
  const provider = providers.get(providerName);
  if (!provider) {
    throw new Error(`Image provider "${providerName}" not found`);
  }
  const models = await provider.listModels();
  return { provider: providerName, models };
}

export type { ImageProvider, ImageGenerationRequest, ImageGenerationResult };
