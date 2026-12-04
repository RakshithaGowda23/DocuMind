import db from '../database/db.ts';
import type {
  ActivityLogRecord,
  DocumentRecord,
  ExtractedPage,
  FileFormat,
  NlpAnalysisSummary,
  StoredChunk,
} from '../types.ts';

interface DocumentRow {
  id: string;
  filename: string;
  original_name: string;
  file_format: string;
  file_size: number;
  page_count: number;
  word_count: number;
  chunk_count: number;
  status: string;
  error_message: string | null;
  nlp_summary_json: string | null;
  created_at: string;
}

interface ChunkRow {
  id: string;
  document_id: string;
  filename: string;
  file_format: string;
  page_number: number;
  section_title: string;
  chunk_index: number;
  content: string;
  preprocessed_tokens_json: string;
  tf_vector_json: string;
  embedding_json: string;
  char_start: number;
  char_end: number;
}

function mapDocumentRow(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    filename: row.filename,
    originalName: row.original_name,
    fileFormat: row.file_format as FileFormat,
    fileSize: row.file_size,
    pageCount: row.page_count,
    wordCount: row.word_count,
    chunkCount: row.chunk_count,
    status: row.status as DocumentRecord['status'],
    errorMessage: row.error_message,
    nlpSummary: row.nlp_summary_json
      ? (JSON.parse(row.nlp_summary_json) as NlpAnalysisSummary)
      : null,
    createdAt: row.created_at,
  };
}

export function insertDocumentShell(doc: {
  id: string;
  filename: string;
  originalName: string;
  fileFormat: FileFormat;
  fileSize: number;
}): void {
  const stmt = db.prepare(`
    INSERT INTO documents (
      id, filename, original_name, file_format, file_size,
      page_count, word_count, chunk_count, status, error_message, nlp_summary_json, created_at
    ) VALUES (?, ?, ?, ?, ?, 0, 0, 0, 'processing', NULL, NULL, ?)
  `);
  stmt.run(
    doc.id,
    doc.filename,
    doc.originalName,
    doc.fileFormat,
    doc.fileSize,
    new Date().toISOString()
  );
}

export function markDocumentReady(params: {
  id: string;
  pageCount: number;
  wordCount: number;
  chunkCount: number;
  nlpSummary: NlpAnalysisSummary;
}): void {
  const stmt = db.prepare(`
    UPDATE documents
    SET page_count = ?, word_count = ?, chunk_count = ?, status = 'ready',
        error_message = NULL, nlp_summary_json = ?
    WHERE id = ?
  `);
  stmt.run(
    params.pageCount,
    params.wordCount,
    params.chunkCount,
    JSON.stringify(params.nlpSummary),
    params.id
  );
}

export function markDocumentError(id: string, errorMessage: string): void {
  const stmt = db.prepare(`
    UPDATE documents
    SET status = 'error', error_message = ?
    WHERE id = ?
  `);
  stmt.run(errorMessage, id);
}

export function saveDocumentPages(documentId: string, pages: ExtractedPage[]): void {
  const insertPage = db.prepare(`
    INSERT INTO document_pages (id, document_id, page_number, section_title, raw_text, cleaned_text)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const page of pages) {
    insertPage.run(
      `${documentId}-p${page.pageNumber}`,
      documentId,
      page.pageNumber,
      page.sectionTitle,
      page.rawText,
      page.cleanedText
    );
  }
}

export function saveDocumentChunks(chunks: StoredChunk[]): void {
  const insertChunk = db.prepare(`
    INSERT INTO document_chunks (
      id, document_id, filename, file_format, page_number, section_title,
      chunk_index, content, preprocessed_tokens_json, tf_vector_json, embedding_json,
      char_start, char_end
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const chunk of chunks) {
    insertChunk.run(
      chunk.id,
      chunk.documentId,
      chunk.filename,
      chunk.fileFormat,
      chunk.pageNumber,
      chunk.sectionTitle,
      chunk.chunkIndex,
      chunk.content,
      JSON.stringify(chunk.preprocessedTokens),
      JSON.stringify(chunk.tfVector),
      JSON.stringify(chunk.embedding),
      chunk.charStart,
      chunk.charEnd
    );
  }
}

export function listDocuments(): DocumentRecord[] {
  const rows = db
    .prepare('SELECT * FROM documents ORDER BY created_at DESC')
    .all() as unknown as DocumentRow[];
  return rows.map(mapDocumentRow);
}

export function getDocumentById(id: string): DocumentRecord | null {
  const row = db
    .prepare('SELECT * FROM documents WHERE id = ?')
    .get(id) as unknown as DocumentRow | undefined;
  return row ? mapDocumentRow(row) : null;
}

export function getDocumentPages(documentId: string): ExtractedPage[] {
  const rows = db
    .prepare(
      'SELECT page_number, section_title, raw_text, cleaned_text FROM document_pages WHERE document_id = ? ORDER BY page_number ASC'
    )
    .all(documentId) as unknown as Array<{
    page_number: number;
    section_title: string;
    raw_text: string;
    cleaned_text: string;
  }>;

  return rows.map((r) => ({
    pageNumber: r.page_number,
    sectionTitle: r.section_title,
    rawText: r.raw_text,
    cleanedText: r.cleaned_text,
  }));
}

export function getChunksForDocuments(documentIds?: string[]): StoredChunk[] {
  let rows: ChunkRow[];
  if (documentIds && documentIds.length > 0) {
    const placeholders = documentIds.map(() => '?').join(',');
    rows = db
      .prepare(
        `SELECT * FROM document_chunks WHERE document_id IN (${placeholders}) ORDER BY document_id, chunk_index ASC`
      )
      .all(...documentIds) as unknown as ChunkRow[];
  } else {
    rows = db
      .prepare('SELECT * FROM document_chunks ORDER BY document_id, chunk_index ASC')
      .all() as unknown as ChunkRow[];
  }

  return rows.map((r) => ({
    id: r.id,
    documentId: r.document_id,
    filename: r.filename,
    fileFormat: r.file_format as FileFormat,
    pageNumber: r.page_number,
    sectionTitle: r.section_title,
    chunkIndex: r.chunk_index,
    content: r.content,
    preprocessedTokens: JSON.parse(r.preprocessed_tokens_json) as string[],
    tfVector: JSON.parse(r.tf_vector_json) as Record<string, number>,
    embedding: JSON.parse(r.embedding_json) as number[],
    charStart: r.char_start,
    charEnd: r.char_end,
  }));
}

export function deleteDocumentById(id: string): boolean {
  const result = db.prepare('DELETE FROM documents WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function getRecentActivity(limit = 12): ActivityLogRecord[] {
  const rows = db
    .prepare('SELECT id, action, detail, created_at FROM activity_log ORDER BY created_at DESC LIMIT ?')
    .all(limit) as unknown as Array<{
    id: string;
    action: string;
    detail: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    detail: r.detail,
    createdAt: r.created_at,
  }));
}
