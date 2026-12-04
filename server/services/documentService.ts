import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { logActivity } from '../database/db.ts';
import {
  extractDocumentPages,
  resolveSafeUploadPath,
  UPLOADS_DIR,
} from '../nlp/documentProcessor.ts';
import {
  analyzeDocumentNlp,
  buildTermFrequencyVector,
  preprocessForNlp,
} from '../nlp/textPreprocessor.ts';
import { chunkDocumentPages } from '../rag/chunking.ts';
import { embedTexts } from '../rag/embeddings.ts';
import {
  deleteDocumentById,
  getDocumentById,
  insertDocumentShell,
  markDocumentError,
  markDocumentReady,
  saveDocumentChunks,
  saveDocumentPages,
} from '../rag/vectorStore.ts';
import type { DocumentRecord, FileFormat, StoredChunk } from '../types.ts';

export async function processAndIndexDocument(params: {
  storedFilename: string;
  originalName: string;
  fileFormat: FileFormat;
  fileSize: number;
  filePath: string;
  chunkSize?: number;
  chunkOverlap?: number;
}): Promise<DocumentRecord> {
  const docId = crypto.randomUUID();

  insertDocumentShell({
    id: docId,
    filename: params.storedFilename,
    originalName: params.originalName,
    fileFormat: params.fileFormat,
    fileSize: params.fileSize,
  });

  try {
    // 1. Extract text with page / section metadata
    const pages = await extractDocumentPages(params.filePath, params.fileFormat);

    // 2. Run non-destructive NLP analysis across combined text
    const fullText = pages.map((p) => p.cleanedText).join('\n\n');
    const nlpSummary = analyzeDocumentNlp(fullText);
    const wordCount = fullText.split(/\s+/).filter(Boolean).length;

    // 3. Chunk pages with recursive character splitting & overlap
    const chunkInputs = chunkDocumentPages(
      docId,
      params.originalName,
      params.fileFormat,
      pages,
      {
        chunkSize: params.chunkSize,
        chunkOverlap: params.chunkOverlap,
      }
    );

    if (chunkInputs.length === 0) {
      throw new Error('Document produced zero text chunks after preprocessing.');
    }

    // 4. Generate semantic embeddings using Gemini Embedding 2
    const embeddings = await embedTexts(chunkInputs.map((c) => c.content));

    // 5. Build TF vectors and lemmatized token lists per chunk
    const storedChunks: StoredChunk[] = chunkInputs.map((chunk, i) => {
      const { lemmas } = preprocessForNlp(chunk.content, true);
      const tfVector = buildTermFrequencyVector(lemmas);
      return {
        ...chunk,
        preprocessedTokens: lemmas,
        tfVector,
        embedding: embeddings[i] ?? [],
      };
    });

    // 6. Persist pages, chunks, and ready status
    saveDocumentPages(docId, pages);
    saveDocumentChunks(storedChunks);

    markDocumentReady({
      id: docId,
      pageCount: pages.length,
      wordCount,
      chunkCount: storedChunks.length,
      nlpSummary,
    });

    logActivity(
      crypto.randomUUID(),
      'Document Indexed',
      `Processed "${params.originalName}" (${pages.length} ${params.fileFormat === 'pdf' ? 'pages' : 'sections'}, ${storedChunks.length} chunks)`
    );

    const record = getDocumentById(docId);
    if (!record) {
      throw new Error('Failed to load newly indexed document.');
    }
    return record;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Document processing failed.';
    markDocumentError(docId, message);
    logActivity(
      crypto.randomUUID(),
      'Processing Error',
      `Failed to process "${params.originalName}": ${message}`
    );
    throw err;
  }
}

export async function removeDocumentAndFiles(documentId: string): Promise<boolean> {
  const doc = getDocumentById(documentId);
  if (!doc) return false;

  // Delete from SQLite (cascades to document_pages and document_chunks)
  const deleted = deleteDocumentById(documentId);

  // Remove uploaded binary safely within UPLOADS_DIR
  if (doc.filename) {
    try {
      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      const targetPath = resolveSafeUploadPath(path.basename(doc.filename));
      await fs.unlink(targetPath).catch(() => undefined);
    } catch {
      // Ignore if already deleted or virtual sample path
    }
  }

  if (deleted) {
    logActivity(
      crypto.randomUUID(),
      'Document Deleted',
      `Removed "${doc.originalName}" and its vector chunks`
    );
  }
  return deleted;
}
