import { buildTermFrequencyVector, preprocessForNlp } from '../nlp/textPreprocessor.ts';
import type { RetrievalMode, StoredChunk } from '../types.ts';
import { cosineSimilarity, embedSingleQuery } from './embeddings.ts';
import { getChunksForDocuments } from './vectorStore.ts';

/**
 * Dual-Strategy Retriever Module
 *
 * Implements two distinct information retrieval paradigms plus hybrid fusion:
 * 1. Semantic Vector Retrieval: Dense Gemini Embedding 2 cosine similarity.
 * 2. TF-IDF Lexical Retrieval: Statistical term-frequency * inverse-document-
 *    frequency over lemmatized chunk vocabularies + sparse cosine similarity.
 * 3. Hybrid Retrieval: Weighted fusion (0.72 semantic + 0.28 TF-IDF) for
 *    both conceptual recall and exact terminology precision.
 */

export interface RetrievedChunk {
  chunk: StoredChunk;
  score: number;
  semanticScore: number;
  tfidfScore: number;
}

export function computeTfIdfScores(
  query: string,
  chunks: StoredChunk[]
): Map<string, number> {
  const scores = new Map<string, number>();
  if (chunks.length === 0) return scores;

  const { lemmas: queryLemmas } = preprocessForNlp(query, true);
  if (queryLemmas.length === 0) {
    for (const c of chunks) scores.set(c.id, 0);
    return scores;
  }

  const queryTf = buildTermFrequencyVector(queryLemmas);
  const N = chunks.length;

  // Compute Document Frequency across chunk corpus for terms appearing in query or chunks
  const dfMap: Record<string, number> = {};
  for (const chunk of chunks) {
    for (const term of Object.keys(chunk.tfVector)) {
      dfMap[term] = (dfMap[term] ?? 0) + 1;
    }
  }

  const idf = (term: string): number => {
    const df = dfMap[term] ?? 0;
    return Math.log((N + 1) / (df + 1)) + 1;
  };

  // Query TF-IDF vector norm
  let queryNormSq = 0;
  const queryTfIdf: Record<string, number> = {};
  for (const [term, tf] of Object.entries(queryTf)) {
    const w = tf * idf(term);
    queryTfIdf[term] = w;
    queryNormSq += w * w;
  }
  const queryNorm = Math.sqrt(queryNormSq);
  if (queryNorm === 0) {
    for (const c of chunks) scores.set(c.id, 0);
    return scores;
  }

  for (const chunk of chunks) {
    let dot = 0;
    let docNormSq = 0;
    for (const [term, tf] of Object.entries(chunk.tfVector)) {
      const w = tf * idf(term);
      docNormSq += w * w;
      if (queryTfIdf[term] !== undefined) {
        dot += w * queryTfIdf[term];
      }
    }
    const docNorm = Math.sqrt(docNormSq);
    const sim = docNorm === 0 ? 0 : dot / (queryNorm * docNorm);
    scores.set(chunk.id, sim);
  }

  return scores;
}

export async function retrieveRelevantChunks(params: {
  query: string;
  documentIds?: string[];
  topK?: number;
  mode?: RetrievalMode;
  precomputedQueryEmbedding?: number[];
}): Promise<{
  results: RetrievedChunk[];
  retrievalLatencyMs: number;
  totalChunksSearched: number;
}> {
  const start = Date.now();
  const topK = params.topK ?? 6;
  const mode: RetrievalMode = params.mode ?? 'semantic';
  const chunks = getChunksForDocuments(params.documentIds);

  if (chunks.length === 0) {
    return {
      results: [],
      retrievalLatencyMs: Date.now() - start,
      totalChunksSearched: 0,
    };
  }

  const tfidfMap = computeTfIdfScores(params.query, chunks);

  let queryEmbedding: number[] = [];
  if (mode === 'semantic' || mode === 'hybrid') {
    queryEmbedding =
      params.precomputedQueryEmbedding ?? (await embedSingleQuery(params.query));
  }

  const scored: RetrievedChunk[] = chunks.map((chunk) => {
    const tfidfScore = tfidfMap.get(chunk.id) ?? 0;
    const semanticScore =
      queryEmbedding.length > 0 && chunk.embedding.length > 0
        ? Math.max(0, cosineSimilarity(queryEmbedding, chunk.embedding))
        : 0;

    let score = semanticScore;
    if (mode === 'tfidf') {
      score = tfidfScore;
    } else if (mode === 'hybrid') {
      score = 0.72 * semanticScore + 0.28 * tfidfScore;
    }

    return {
      chunk,
      score,
      semanticScore,
      tfidfScore,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  return {
    results: scored.slice(0, topK),
    retrievalLatencyMs: Date.now() - start,
    totalChunksSearched: chunks.length,
  };
}
