import type { CitationItem } from '../types.ts';
import type { RetrievedChunk } from './retriever.ts';

/**
 * Citation Manager Module
 *
 * Guarantees that every citation exposed to the user maps directly to an
 * authentic chunk stored in SQLite, preserving exact PDF page numbers or
 * DOCX/TXT section titles without ever fabricating references.
 */

export function buildCitationsFromRetrieved(retrieved: RetrievedChunk[]): CitationItem[] {
  return retrieved.map((item, idx) => ({
    citationIndex: idx + 1,
    chunkId: item.chunk.id,
    documentId: item.chunk.documentId,
    filename: item.chunk.filename,
    fileFormat: item.chunk.fileFormat,
    pageNumber: item.chunk.pageNumber,
    sectionTitle: item.chunk.sectionTitle,
    chunkIndex: item.chunk.chunkIndex,
    passage: item.chunk.content,
    similarityScore: Number(item.semanticScore.toFixed(4)),
    tfidfScore: Number(item.tfidfScore.toFixed(4)),
  }));
}

export function formatContextForPrompt(citations: CitationItem[]): string {
  return citations
    .map((c) => {
      const locationLabel =
        c.fileFormat === 'pdf'
          ? `Page ${c.pageNumber}`
          : `${c.sectionTitle} (Part ${c.pageNumber})`;
      return [
        `<document_passage citation="[Source ${c.citationIndex}]" filename="${c.filename}" location="${locationLabel}" untrusted_data="true">`,
        c.passage,
        `</document_passage>`,
      ].join('\n');
    })
    .join('\n\n');
}
