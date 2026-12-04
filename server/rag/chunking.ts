import crypto from 'node:crypto';
import type { DocumentChunkInput, ExtractedPage, FileFormat } from '../types.ts';

/**
 * Recursive Character Text Splitter
 *
 * Divides extracted page/section text into overlapping semantic chunks while
 * respecting paragraph, sentence, and word boundaries.
 * Never merges separate pages or unrelated document sections together so
 * every chunk preserves exact page-level or section-level citation metadata.
 */

export interface ChunkingOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

const SEPARATORS = ['\n\n', '\n', '. ', '; ', ', ', ' ', ''];

function recursiveSplitText(text: string, chunkSize: number, separators: string[]): string[] {
  if (text.length <= chunkSize) {
    return [text];
  }

  const separator = separators.find((sep) => sep === '' || text.includes(sep)) ?? '';
  const parts = separator === '' ? [...text] : text.split(separator);
  const nextSeparators = separators.slice(separators.indexOf(separator) + 1);

  const chunks: string[] = [];
  let current = '';

  for (const part of parts) {
    const candidate = current ? `${current}${separator}${part}` : part;
    if (candidate.length <= chunkSize) {
      current = candidate;
    } else {
      if (current) {
        chunks.push(current.trim());
      }
      if (part.length > chunkSize && nextSeparators.length > 0) {
        chunks.push(...recursiveSplitText(part, chunkSize, nextSeparators));
        current = '';
      } else {
        current = part;
      }
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks.filter((c) => c.length > 0);
}

export function chunkDocumentPages(
  documentId: string,
  filename: string,
  fileFormat: FileFormat,
  pages: ExtractedPage[],
  options: ChunkingOptions = {}
): DocumentChunkInput[] {
  const chunkSize = Math.max(250, options.chunkSize ?? 900);
  const chunkOverlap = Math.min(Math.floor(chunkSize / 2), options.chunkOverlap ?? 160);

  const results: DocumentChunkInput[] = [];
  let globalChunkIndex = 0;

  for (const page of pages) {
    const text = page.cleanedText;
    if (!text.trim()) continue;

    const rawSegments = recursiveSplitText(text, chunkSize, SEPARATORS);

    // Apply sliding overlap between consecutive segments within the SAME page/section
    let searchCursor = 0;
    for (let i = 0; i < rawSegments.length; i++) {
      let segment = rawSegments[i];
      if (i > 0 && chunkOverlap > 0) {
        const prev = rawSegments[i - 1];
        const overlapSlice = prev.slice(-chunkOverlap).trim();
        // Snap overlap start to nearest word boundary
        const firstSpace = overlapSlice.indexOf(' ');
        const cleanOverlap =
          firstSpace > 0 && firstSpace < overlapSlice.length - 10
            ? overlapSlice.slice(firstSpace + 1)
            : overlapSlice;
        if (cleanOverlap && !segment.startsWith(cleanOverlap)) {
          segment = `${cleanOverlap} ${segment}`.trim();
        }
      }

      const coreSegment = rawSegments[i];
      const foundAt = text.indexOf(coreSegment, Math.max(0, searchCursor - 50));
      const charStart = foundAt >= 0 ? foundAt : searchCursor;
      const charEnd = charStart + coreSegment.length;
      searchCursor = charEnd;

      results.push({
        id: crypto.randomUUID(),
        documentId,
        filename,
        fileFormat,
        pageNumber: page.pageNumber,
        sectionTitle: page.sectionTitle,
        chunkIndex: globalChunkIndex++,
        content: segment,
        charStart,
        charEnd,
      });
    }
  }

  return results;
}
