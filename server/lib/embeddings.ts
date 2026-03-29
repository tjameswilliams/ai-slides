import { db, schema } from "../db/client";
import { eq } from "drizzle-orm";
import { newId } from "./nanoid";

interface EmbeddingConfig {
  apiBaseUrl: string;
  apiKey: string;
  model: string;
}

async function getEmbeddingConfig(): Promise<EmbeddingConfig> {
  const rows = await db.select().from(schema.settings);
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return {
    apiBaseUrl: map.embeddingApiBaseUrl || map.apiBaseUrl || "http://localhost:11434/v1",
    apiKey: map.embeddingApiKey || map.apiKey || "ollama",
    model: map.embeddingModel || "text-embedding-3-small",
  };
}

async function fetchEmbeddings(texts: string[]): Promise<number[][]> {
  const config = await getEmbeddingConfig();

  const res = await fetch(`${config.apiBaseUrl}/embeddings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      input: texts,
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Embedding API error ${res.status}: ${errorText}`);
  }

  const data = await res.json();
  const sorted = (data.data as Array<{ embedding: number[]; index: number }>)
    .sort((a, b) => a.index - b.index);
  return sorted.map((d) => d.embedding);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

const CHUNK_TARGET_CHARS = 500;

/**
 * Collect all text content from a presentation's slides and elements,
 * then split into chunks for embedding.
 */
export function chunkPresentationText(slideTexts: Array<{ slideIndex: number; text: string }>): Array<{ slideIndex: number; chunk: string }> {
  const chunks: Array<{ slideIndex: number; chunk: string }> = [];

  for (const { slideIndex, text } of slideTexts) {
    if (!text.trim()) continue;

    const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length > 0);
    let current = "";

    for (const para of paragraphs) {
      if (current.length + para.length > CHUNK_TARGET_CHARS && current.length > 0) {
        chunks.push({ slideIndex, chunk: current.trim() });
        current = para;
      } else {
        current += (current ? "\n\n" : "") + para;
      }
    }
    if (current.trim().length > 0) {
      chunks.push({ slideIndex, chunk: current.trim() });
    }
  }

  return chunks;
}

/**
 * Generate embeddings for a presentation's content.
 * Extracts text from all text elements across all slides.
 */
export async function embedPresentation(presentationId: string): Promise<number> {
  // Clear existing embeddings
  await db.delete(schema.presentationEmbeddings)
    .where(eq(schema.presentationEmbeddings.presentationId, presentationId));

  // Load all slides
  const slides = await db.select().from(schema.slides)
    .where(eq(schema.slides.presentationId, presentationId));

  if (slides.length === 0) return 0;

  // Collect text content from all text elements per slide
  const slideTexts: Array<{ slideIndex: number; text: string }> = [];

  for (const slide of slides) {
    const elements = await db.select().from(schema.elements)
      .where(eq(schema.elements.slideId, slide.id));

    const textContent = elements
      .filter((el) => el.type === "text" && el.content)
      .map((el) => el.content!)
      .join("\n\n");

    if (textContent.trim()) {
      slideTexts.push({ slideIndex: slide.order, text: textContent });
    }
  }

  // Chunk content
  const chunks = chunkPresentationText(slideTexts);
  if (chunks.length === 0) return 0;

  // Batch embed
  const BATCH_SIZE = 100;
  const now = new Date().toISOString();
  let stored = 0;

  for (let b = 0; b < chunks.length; b += BATCH_SIZE) {
    const batch = chunks.slice(b, b + BATCH_SIZE);
    const embeddings = await fetchEmbeddings(batch.map((c) => c.chunk));

    for (let i = 0; i < batch.length; i++) {
      await db.insert(schema.presentationEmbeddings).values({
        id: newId(),
        presentationId,
        slideIndex: batch[i].slideIndex,
        chunkText: batch[i].chunk,
        embedding: JSON.stringify(embeddings[i]),
        createdAt: now,
      });
      stored++;
    }
  }

  return stored;
}

export interface SemanticSearchResult {
  presentationId: string;
  presentationTitle: string;
  slideIndex: number;
  chunkText: string;
  score: number;
}

/**
 * Semantic search across presentation embeddings for a project.
 */
export async function searchPresentationsSemantic(
  projectId: string,
  query: string,
  opts: { topK?: number } = {}
): Promise<SemanticSearchResult[]> {
  const topK = opts.topK ?? 10;

  // Embed the query
  const [queryEmbedding] = await fetchEmbeddings([query]);

  // Load all project presentations
  const presentations = await db.select().from(schema.presentations)
    .where(eq(schema.presentations.projectId, projectId));
  const presMap = new Map(presentations.map((p) => [p.id, p]));

  // Load all embeddings for project presentations
  const allEmbeddings: Array<typeof schema.presentationEmbeddings.$inferSelect> = [];
  for (const pres of presentations) {
    const rows = await db.select().from(schema.presentationEmbeddings)
      .where(eq(schema.presentationEmbeddings.presentationId, pres.id));
    allEmbeddings.push(...rows);
  }

  // Score each embedding
  const scored = allEmbeddings.map((e) => {
    const vec = JSON.parse(e.embedding) as number[];
    return {
      entry: e,
      score: cosineSimilarity(queryEmbedding, vec),
    };
  });

  // Sort by score, take top-k
  scored.sort((a, b) => b.score - a.score);
  const topResults = scored.slice(0, topK);

  return topResults.map(({ entry, score }) => {
    const pres = presMap.get(entry.presentationId);
    return {
      presentationId: entry.presentationId,
      presentationTitle: pres?.title ?? "Unknown",
      slideIndex: entry.slideIndex,
      chunkText: entry.chunkText,
      score,
    };
  });
}
