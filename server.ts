import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import {
  MAX_FILE_SIZE_BYTES,
  resolveSafeUploadPath,
  UPLOADS_DIR,
  validateUploadedFile,
} from './server/nlp/documentProcessor.ts';
import { clearChatHistory, executeRagQuery, getChatHistory } from './server/rag/ragPipeline.ts';
import {
  getDocumentById,
  getDocumentPages,
  getRecentActivity,
  listDocuments,
} from './server/rag/vectorStore.ts';
import { compareDocuments } from './server/services/comparison.ts';
import { processAndIndexDocument, removeDocumentAndFiles } from './server/services/documentService.ts';
import {
  getLatestEvaluationRun,
  loadSampleCorpus,
  runEvaluationSuite,
} from './server/services/evaluation.ts';
import { summarizeDocument } from './server/services/summarizer.ts';
import type { RetrievalMode, SummaryMode } from './server/types.ts';

async function bootstrapServer() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  if (allowedOrigin) {
    const origins = allowedOrigin.split(',').map((o) => o.trim()).filter(Boolean);
    app.use('/api', (req, res, next) => {
      const reqOrigin = req.headers.origin;
      if (reqOrigin && origins.includes(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      }
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
      next();
    });
  }

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const safeName = path
        .basename(file.originalname)
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`);
    },
  });

  const upload = multer({
    storage,
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
      files: 10,
    },
  });

  // Health Check
  app.get('/api/health', (_req: Request, res: Response) => {
    const docs = listDocuments();
    res.json({
      status: 'ok',
      service: 'DocuMind RAG Engine',
      geminiConfigured:
        Boolean(process.env.GEMINI_API_KEY) &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      documentCount: docs.length,
      timestamp: new Date().toISOString(),
    });
  });

  // Dashboard Overview
  app.get('/api/dashboard', (_req: Request, res: Response) => {
    try {
      const documents = listDocuments();
      const activity = getRecentActivity(10);
      const chatHistory = getChatHistory(200);
      const readyDocs = documents.filter((d) => d.status === 'ready');
      const totalChunks = readyDocs.reduce((acc, d) => acc + d.chunkCount, 0);
      const totalPages = readyDocs.reduce((acc, d) => acc + d.pageCount, 0);
      const totalWords = readyDocs.reduce((acc, d) => acc + d.wordCount, 0);

      res.json({
        stats: {
          totalDocuments: documents.length,
          readyDocuments: readyDocs.length,
          processingDocuments: documents.filter((d) => d.status === 'processing').length,
          errorDocuments: documents.filter((d) => d.status === 'error').length,
          totalChunks,
          totalPages,
          totalWords,
          totalQueries: chatHistory.filter((m) => m.role === 'user').length,
        },
        documents,
        activity,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch dashboard data.';
      res.status(500).json({ error: msg });
    }
  });

  // Upload multiple documents (PDF, DOCX, TXT)
  app.post('/api/documents/upload', (req: Request, res: Response) => {
    upload.array('files', 10)(req, res, async (multerErr: unknown) => {
      if (multerErr) {
        const message =
          multerErr instanceof Error ? multerErr.message : 'File upload failed.';
        res.status(400).json({ error: message });
        return;
      }

      const files = (req.files as Express.Multer.File[]) ?? [];
      if (files.length === 0) {
        res.status(400).json({ error: 'No files were attached to the upload request.' });
        return;
      }

      const chunkSize = req.body?.chunkSize ? Number(req.body.chunkSize) : 900;
      const chunkOverlap = req.body?.chunkOverlap ? Number(req.body.chunkOverlap) : 160;

      const results: Array<{
        filename: string;
        status: 'ready' | 'error';
        document?: unknown;
        error?: string;
      }> = [];

      for (const file of files) {
        const safePath = resolveSafeUploadPath(file.filename);
        try {
          const format = validateUploadedFile(file.originalname, file.mimetype, file.size);
          const doc = await processAndIndexDocument({
            storedFilename: file.filename,
            originalName: file.originalname,
            fileFormat: format,
            fileSize: file.size,
            filePath: safePath,
            chunkSize: Number.isFinite(chunkSize) ? chunkSize : 900,
            chunkOverlap: Number.isFinite(chunkOverlap) ? chunkOverlap : 160,
          });
          results.push({ filename: file.originalname, status: 'ready', document: doc });
        } catch (err: unknown) {
          await fs.unlink(safePath).catch(() => undefined);
          const message = err instanceof Error ? err.message : 'Failed to process file.';
          results.push({ filename: file.originalname, status: 'error', error: message });
        }
      }

      const anySuccess = results.some((r) => r.status === 'ready');
      const firstError = results.find((r) => r.status === 'error')?.error;
      res.status(anySuccess ? 200 : 400).json({
        results,
        ...(anySuccess ? {} : { error: firstError || 'Failed to process uploaded files.' }),
      });
    });
  });

  // Load sample corpus through the real NLP + embedding pipeline
  app.post('/api/documents/load-samples', async (_req: Request, res: Response) => {
    try {
      const outcome = await loadSampleCorpus();
      res.json({
        loadedCount: outcome.loaded.length,
        skippedCount: outcome.skipped.length,
        loaded: outcome.loaded,
        skipped: outcome.skipped,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load sample corpus.';
      res.status(500).json({ error: msg });
    }
  });

  // List documents
  app.get('/api/documents', (_req: Request, res: Response) => {
    res.json({ documents: listDocuments() });
  });

  // Get document details + extracted pages/sections (for citation viewer)
  app.get('/api/documents/:documentId', (req: Request, res: Response) => {
    const documentId = String(req.params.documentId);
    const doc = getDocumentById(documentId);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const pages = getDocumentPages(documentId);
    res.json({ document: doc, pages });
  });

  // Delete document and its vector records
  app.delete('/api/documents/:documentId', async (req: Request, res: Response) => {
    const documentId = String(req.params.documentId);
    const deleted = await removeDocumentAndFiles(documentId);
    if (!deleted) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ deleted: true, documentId });
  });

  // Chat Q&A endpoints
  app.post('/api/chat/ask', async (req: Request, res: Response) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question) {
        res.status(400).json({ error: 'Please enter a non-empty question.' });
        return;
      }

      const documentIds = Array.isArray(req.body?.documentIds)
        ? req.body.documentIds.filter((id: unknown): id is string => typeof id === 'string')
        : [];
      const modeRaw = req.body?.retrievalMode;
      const retrievalMode: RetrievalMode =
        modeRaw === 'tfidf' || modeRaw === 'hybrid' || modeRaw === 'semantic'
          ? modeRaw
          : 'semantic';

      const result = await executeRagQuery({
        question,
        documentIds,
        retrievalMode,
        topK: 6,
      });

      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate RAG answer.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/chat/history', (_req: Request, res: Response) => {
    res.json({ messages: getChatHistory(100) });
  });

  app.delete('/api/chat/history', (_req: Request, res: Response) => {
    clearChatHistory();
    res.json({ cleared: true });
  });

  // Multi-document comparison
  app.post('/api/compare', async (req: Request, res: Response) => {
    try {
      const documentIds = Array.isArray(req.body?.documentIds)
        ? req.body.documentIds.filter((id: unknown): id is string => typeof id === 'string')
        : [];
      const question =
        typeof req.body?.question === 'string' ? req.body.question.trim() : '';

      if (documentIds.length < 2) {
        res.status(400).json({ error: 'Select at least 2 processed documents to compare.' });
        return;
      }

      const comparison = await compareDocuments({ documentIds, question });
      res.json(comparison);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Document comparison failed.';
      res.status(500).json({ error: msg });
    }
  });

  // Summarization
  app.post('/api/summarize', async (req: Request, res: Response) => {
    try {
      const documentId =
        typeof req.body?.documentId === 'string' ? req.body.documentId.trim() : '';
      const modeRaw = req.body?.mode;
      const mode: SummaryMode =
        modeRaw === 'short' || modeRaw === 'detailed' || modeRaw === 'section'
          ? modeRaw
          : 'short';

      if (!documentId) {
        res.status(400).json({ error: 'Please select a document to summarize.' });
        return;
      }

      const summary = await summarizeDocument({ documentId, mode });
      res.json(summary);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Document summarization failed.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/summarize/section', async (req: Request, res: Response) => {
    try {
      const documentId =
        typeof req.body?.documentId === 'string' ? req.body.documentId.trim() : '';
      if (!documentId) {
        res.status(400).json({ error: 'Please select a document to summarize.' });
        return;
      }
      const summary = await summarizeDocument({ documentId, mode: 'section' });
      res.json(summary);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Section summarization failed.';
      res.status(500).json({ error: msg });
    }
  });

  // Evaluation Lab APIs
  app.get('/api/evaluation/latest', (_req: Request, res: Response) => {
    res.json({ evaluation: getLatestEvaluationRun() });
  });

  app.post('/api/evaluation/run', async (_req: Request, res: Response) => {
    try {
      const evaluation = await runEvaluationSuite();
      res.json({ evaluation });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Evaluation run failed.';
      res.status(500).json({ error: msg });
    }
  });

  // Vite middleware in dev / static files in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`DocuMind server listening on http://0.0.0.0:${port}`);
  });
}

bootstrapServer().catch((err) => {
  console.error('Failed to start DocuMind server:', err);
  process.exit(1);
});
