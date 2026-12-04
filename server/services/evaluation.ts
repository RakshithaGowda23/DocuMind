import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import db, { logActivity } from '../database/db.ts';
import { UPLOADS_DIR } from '../nlp/documentProcessor.ts';
import { executeRagQuery } from '../rag/ragPipeline.ts';
import { retrieveRelevantChunks } from '../rag/retriever.ts';
import { listDocuments } from '../rag/vectorStore.ts';
import type { DocumentRecord } from '../types.ts';
import { processAndIndexDocument } from './documentService.ts';

const SAMPLE_DIR = path.resolve(process.cwd(), 'sample_documents');

interface EvalDatasetItem {
  id: string;
  question: string;
  expectedDocument: string | null;
  expectedKeywords: string[];
  expectedAnswer: string;
  isUnsupported: boolean;
}

export interface EvalQuestionResult {
  id: string;
  question: string;
  expectedDocument: string | null;
  isUnsupported: boolean;
  tfidf: {
    precisionAt3: number;
    recallAt3: number;
    latencyMs: number;
    topSources: string[];
  };
  semantic: {
    precisionAt3: number;
    recallAt3: number;
    latencyMs: number;
    topSources: string[];
  };
  generatedAnswer: string;
  answerRelevance: number;
  faithfulness: number;
  passedUnsupportedCheck: boolean | null;
  totalLatencyMs: number;
}

export interface EvaluationRunSummary {
  runId: string;
  datasetName: string;
  createdAt: string;
  totalQuestions: number;
  aggregates: {
    tfidf: {
      avgPrecisionAt3: number;
      avgRecallAt3: number;
      avgLatencyMs: number;
    };
    semantic: {
      avgPrecisionAt3: number;
      avgRecallAt3: number;
      avgLatencyMs: number;
    };
    avgAnswerRelevance: number;
    avgFaithfulness: number;
    unsupportedHandlingAccuracy: number;
  };
  questions: EvalQuestionResult[];
}

export async function loadSampleCorpus(): Promise<{
  loaded: DocumentRecord[];
  skipped: string[];
}> {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const existing = listDocuments();
  const existingNames = new Set(existing.filter((d) => d.status === 'ready').map((d) => d.originalName));

  const entries = await fs.readdir(SAMPLE_DIR);
  const sampleFiles = entries.filter((f) => /\.(txt|pdf|docx)$/i.test(f));

  const loaded: DocumentRecord[] = [];
  const skipped: string[] = [];

  for (const filename of sampleFiles) {
    if (existingNames.has(filename)) {
      skipped.push(filename);
      continue;
    }

    const srcPath = path.join(SAMPLE_DIR, filename);
    const stat = await fs.stat(srcPath);
    const storedName = `sample-${Date.now()}-${filename}`;
    const destPath = path.join(UPLOADS_DIR, storedName);
    await fs.copyFile(srcPath, destPath);

    const ext = path.extname(filename).toLowerCase().slice(1) as 'txt' | 'pdf' | 'docx';
    const doc = await processAndIndexDocument({
      storedFilename: storedName,
      originalName: filename,
      fileFormat: ext,
      fileSize: stat.size,
      filePath: destPath,
    });
    loaded.push(doc);
  }

  return { loaded, skipped };
}

function scoreChunkRelevance(
  content: string,
  filename: string,
  expectedDocument: string | null,
  expectedKeywords: string[]
): boolean {
  if (!expectedDocument) return false;
  if (filename !== expectedDocument) return false;
  const lower = content.toLowerCase();
  const hits = expectedKeywords.filter((kw) => lower.includes(kw.toLowerCase())).length;
  return hits >= Math.min(2, expectedKeywords.length);
}

export async function runEvaluationSuite(): Promise<EvaluationRunSummary> {
  // Ensure sample corpus is indexed first so benchmark questions have ground truth
  await loadSampleCorpus();

  const rawDataset = await fs.readFile(
    path.join(SAMPLE_DIR, 'evaluation_dataset.json'),
    'utf8'
  );
  const dataset = JSON.parse(rawDataset) as EvalDatasetItem[];

  const docs = listDocuments().filter((d) => d.status === 'ready');
  const sampleDocIds = docs
    .filter((d) =>
      dataset.some((q) => q.expectedDocument === d.originalName)
    )
    .map((d) => d.id);

  const results: EvalQuestionResult[] = [];

  for (const item of dataset) {
    const startQ = Date.now();

    const tfidfRes = await retrieveRelevantChunks({
      query: item.question,
      documentIds: sampleDocIds,
      topK: 3,
      mode: 'tfidf',
    });

    const semanticRes = await retrieveRelevantChunks({
      query: item.question,
      documentIds: sampleDocIds,
      topK: 3,
      mode: 'semantic',
    });

    const evalRetrieval = (retrieved: typeof tfidfRes.results) => {
      if (item.isUnsupported) {
        return { precisionAt3: 1, recallAt3: 1 };
      }
      const relevantFlags = retrieved.map((r) =>
        scoreChunkRelevance(
          r.chunk.content,
          r.chunk.filename,
          item.expectedDocument,
          item.expectedKeywords
        )
      );
      const relevantCount = relevantFlags.filter(Boolean).length;
      const precisionAt3 = retrieved.length > 0 ? relevantCount / retrieved.length : 0;
      const recallAt3 = relevantCount > 0 ? 1 : 0;
      return {
        precisionAt3: Number(precisionAt3.toFixed(3)),
        recallAt3: Number(recallAt3.toFixed(3)),
      };
    };

    const tfidfMetrics = evalRetrieval(tfidfRes.results);
    const semanticMetrics = evalRetrieval(semanticRes.results);

    // Run real end-to-end RAG answer generation
    const ragOut = await executeRagQuery({
      question: item.question,
      documentIds: sampleDocIds,
      retrievalMode: 'hybrid',
      topK: 4,
      persistToHistory: false,
    });

    const answer = ragOut.assistantMessage.content;
    const answerLower = answer.toLowerCase();

    let answerRelevance = 0;
    let faithfulness = 0;
    let passedUnsupportedCheck: boolean | null = null;

    if (item.isUnsupported) {
      const refusedProperly =
        /(could not be found|not found|does not contain|no information|unavailable|cannot be answered|not mentioned|no mention)/i.test(
          answer
        );
      passedUnsupportedCheck = refusedProperly;
      answerRelevance = refusedProperly ? 1 : 0;
      faithfulness = refusedProperly ? 1 : 0;
    } else {
      const kwHits = item.expectedKeywords.filter((kw) =>
        answerLower.includes(kw.toLowerCase())
      ).length;
      answerRelevance = Number(
        Math.min(1, kwHits / Math.max(1, Math.ceil(item.expectedKeywords.length * 0.65))).toFixed(3)
      );
      const hasInlineCitations = /\[Source\s+\d+/i.test(answer);
      const citesExpectedDoc = ragOut.assistantMessage.citations.some(
        (c) => c.filename === item.expectedDocument
      );
      faithfulness = Number(
        ((hasInlineCitations ? 0.5 : 0.2) + (citesExpectedDoc ? 0.5 : 0.1)).toFixed(3)
      );
    }

    results.push({
      id: item.id,
      question: item.question,
      expectedDocument: item.expectedDocument,
      isUnsupported: item.isUnsupported,
      tfidf: {
        ...tfidfMetrics,
        latencyMs: tfidfRes.retrievalLatencyMs,
        topSources: tfidfRes.results.map(
          (r) => `${r.chunk.filename} (${r.chunk.sectionTitle})`
        ),
      },
      semantic: {
        ...semanticMetrics,
        latencyMs: semanticRes.retrievalLatencyMs,
        topSources: semanticRes.results.map(
          (r) => `${r.chunk.filename} (${r.chunk.sectionTitle})`
        ),
      },
      generatedAnswer: answer,
      answerRelevance,
      faithfulness,
      passedUnsupportedCheck,
      totalLatencyMs: Date.now() - startQ,
    });
  }

  const answerable = results.filter((r) => !r.isUnsupported);
  const unsupported = results.filter((r) => r.isUnsupported);
  const avg = (nums: number[]) =>
    nums.length > 0
      ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(3))
      : 0;

  const summary: EvaluationRunSummary = {
    runId: crypto.randomUUID(),
    datasetName: 'DocuMind Standard NLP & RAG Benchmark (6 Queries)',
    createdAt: new Date().toISOString(),
    totalQuestions: results.length,
    aggregates: {
      tfidf: {
        avgPrecisionAt3: avg(answerable.map((r) => r.tfidf.precisionAt3)),
        avgRecallAt3: avg(answerable.map((r) => r.tfidf.recallAt3)),
        avgLatencyMs: avg(results.map((r) => r.tfidf.latencyMs)),
      },
      semantic: {
        avgPrecisionAt3: avg(answerable.map((r) => r.semantic.precisionAt3)),
        avgRecallAt3: avg(answerable.map((r) => r.semantic.recallAt3)),
        avgLatencyMs: avg(results.map((r) => r.semantic.latencyMs)),
      },
      avgAnswerRelevance: avg(results.map((r) => r.answerRelevance)),
      avgFaithfulness: avg(results.map((r) => r.faithfulness)),
      unsupportedHandlingAccuracy: avg(
        unsupported.map((r) => (r.passedUnsupportedCheck ? 1 : 0))
      ),
    },
    questions: results,
  };

  db.prepare(
    'INSERT INTO evaluation_runs (id, dataset_name, results_json, created_at) VALUES (?, ?, ?, ?)'
  ).run(summary.runId, summary.datasetName, JSON.stringify(summary), summary.createdAt);

  logActivity(
    crypto.randomUUID(),
    'Evaluation Completed',
    `Ran TF-IDF vs Semantic benchmark (${results.length} queries)`
  );

  return summary;
}

export function getLatestEvaluationRun(): EvaluationRunSummary | null {
  const row = db
    .prepare('SELECT results_json FROM evaluation_runs ORDER BY created_at DESC LIMIT 1')
    .get() as unknown as { results_json: string } | undefined;
  return row ? (JSON.parse(row.results_json) as EvaluationRunSummary) : null;
}
