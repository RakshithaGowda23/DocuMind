import type { ExtractedPage, FileFormat } from '../types/api.ts';
import { cleanExtractedText } from './nlpCore.ts';

export interface BrowserChunkInput {
  id: string;
  documentId: string;
  filename: string;
  fileFormat: FileFormat;
  pageNumber: number;
  sectionTitle: string;
  chunkIndex: number;
  content: string;
  charStart: number;
  charEnd: number;
}

const SEPARATORS = ['\n\n', '\n', '. ', '; ', ', ', ' ', ''];

function recursiveSplitText(text: string, chunkSize: number, separators: string[]): string[] {
  if (text.length <= chunkSize) return [text];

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
      if (current) chunks.push(current.trim());
      if (part.length > chunkSize && nextSeparators.length > 0) {
        chunks.push(...recursiveSplitText(part, chunkSize, nextSeparators));
        current = '';
      } else {
        current = part;
      }
    }
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks.filter((c) => c.length > 0);
}

export function chunkDocumentPagesBrowser(
  documentId: string,
  filename: string,
  fileFormat: FileFormat,
  pages: ExtractedPage[],
  options: { chunkSize?: number; chunkOverlap?: number } = {}
): BrowserChunkInput[] {
  const chunkSize = Math.max(250, options.chunkSize ?? 900);
  const chunkOverlap = Math.min(Math.floor(chunkSize / 2), options.chunkOverlap ?? 160);

  const results: BrowserChunkInput[] = [];
  let globalChunkIndex = 0;

  for (const page of pages) {
    const text = page.cleanedText;
    if (!text.trim()) continue;

    const rawSegments = recursiveSplitText(text, chunkSize, SEPARATORS);
    let searchCursor = 0;

    for (let i = 0; i < rawSegments.length; i++) {
      let segment = rawSegments[i];
      if (i > 0 && chunkOverlap > 0) {
        const prev = rawSegments[i - 1];
        const overlapSlice = prev.slice(-chunkOverlap).trim();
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

export function segmentPlainTextIntoSections(text: string): ExtractedPage[] {
  const cleaned = cleanExtractedText(text);
  if (!cleaned) {
    throw new Error('The text file contains no readable content.');
  }

  const lines = cleaned.split('\n');
  const sections: ExtractedPage[] = [];
  let currentTitle = 'Section 1';
  let buffer: string[] = [];
  let sectionIdx = 1;

  const isHeading = (line: string): string | null => {
    const mdMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (mdMatch) return mdMatch[1].trim();
    const numMatch = line.match(/^(\d+(?:\.\d+)*\.?\s+[A-Z][^\n]{2,80})$/);
    if (numMatch && line.length < 90) return numMatch[1].trim();
    if (
      line.length >= 4 &&
      line.length <= 72 &&
      /^[A-Z0-9][A-Z0-9\s:&,\-–—]+$/.test(line) &&
      /[A-Z]{2,}/.test(line)
    ) {
      return line.trim();
    }
    return null;
  };

  for (const line of lines) {
    const heading = isHeading(line.trim());
    if (heading && buffer.join('\n').trim().length > 80) {
      const rawText = buffer.join('\n').trim();
      sections.push({
        pageNumber: sectionIdx++,
        sectionTitle: currentTitle,
        rawText,
        cleanedText: cleanExtractedText(rawText),
      });
      currentTitle = heading;
      buffer = [];
    } else if (heading && buffer.length === 0) {
      currentTitle = heading;
    } else {
      buffer.push(line);
    }
  }

  const remaining = buffer.join('\n').trim();
  if (remaining) {
    sections.push({
      pageNumber: sectionIdx++,
      sectionTitle: currentTitle,
      rawText: remaining,
      cleanedText: cleanExtractedText(remaining),
    });
  }

  if (sections.length === 1 && sections[0].cleanedText.length > 2400) {
    const paragraphs = sections[0].cleanedText.split(/\n{2,}/);
    const grouped: ExtractedPage[] = [];
    let acc: string[] = [];
    let accLen = 0;
    let idx = 1;
    for (const p of paragraphs) {
      if (accLen + p.length > 1800 && acc.length > 0) {
        const joined = acc.join('\n\n');
        grouped.push({
          pageNumber: idx,
          sectionTitle: `Section ${idx}`,
          rawText: joined,
          cleanedText: joined,
        });
        idx++;
        acc = [p];
        accLen = p.length;
      } else {
        acc.push(p);
        accLen += p.length;
      }
    }
    if (acc.length > 0) {
      const joined = acc.join('\n\n');
      grouped.push({
        pageNumber: idx,
        sectionTitle: `Section ${idx}`,
        rawText: joined,
        cleanedText: joined,
      });
    }
    return grouped;
  }

  return sections;
}
