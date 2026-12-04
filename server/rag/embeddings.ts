import { formatGeminiError, getGeminiClient, withRetry } from './geminiClient.ts';

/**
 * Semantic Embeddings Module
 *
 * Uses Gemini Embedding 2 (`gemini-embedding-2`) to project document chunks
 * and natural-language queries into a shared dense vector space so cosine
 * similarity captures semantic meaning beyond exact lexical overlap.
 */

const EMBEDDING_MODEL = 'gemini-embedding-2';
const EMBED_BATCH_SIZE = 20;
const SINGLE_CONCURRENCY = 5;

export function normalizeVector(vec: number[]): number[] {
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function embedSingleText(text: string): Promise<number[]> {
  const ai = getGeminiClient();
  try {
    const response = await withRetry(() =>
      ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: { parts: [{ text }] },
      })
    );
    const values = response.embeddings?.[0]?.values ?? [];
    if (values.length === 0) {
      throw new Error('Embedding API returned an empty vector.');
    }
    return normalizeVector(values);
  } catch (err: unknown) {
    throw formatGeminiError(err);
  }
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getGeminiClient();
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBED_BATCH_SIZE);

    // Wrap each chunk as an explicit Content object ({ parts: [{ text }] }) so
    // @google/genai treats them as separate items instead of parts of one content.
    try {
      const response = await withRetry(() =>
        ai.models.embedContent({
          model: EMBEDDING_MODEL,
          contents: batch.map((text) => ({ parts: [{ text }] })),
        })
      );

      const embeddings = response.embeddings ?? [];
      if (embeddings.length === batch.length) {
        for (const emb of embeddings) {
          allEmbeddings.push(normalizeVector(emb.values ?? []));
        }
        continue;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      // Fall through to per-item concurrency only if batching isn't supported by the endpoint
      if (!/only supports one content|BatchEmbedContents|400|mismatch/i.test(msg)) {
        throw err;
      }
    }

    // Fallback: bounded-concurrency individual embedContent calls
    for (let j = 0; j < batch.length; j += SINGLE_CONCURRENCY) {
      const slice = batch.slice(j, j + SINGLE_CONCURRENCY);
      const vectors = await Promise.all(slice.map((text) => embedSingleText(text)));
      allEmbeddings.push(...vectors);
    }
  }

  return allEmbeddings;
}

export async function embedSingleQuery(query: string): Promise<number[]> {
  return embedSingleText(query);
}
