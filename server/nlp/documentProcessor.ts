import fs from 'node:fs/promises';
import path from 'node:path';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { cleanExtractedText } from './textPreprocessor.ts';
import type { ExtractedPage, FileFormat } from '../types.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream', // some browsers send generic octet-stream for docx
  'text/plain',
  'text/markdown',
]);

export function resolveSafeUploadPath(filename: string): string {
  const safeBase = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  const resolved = path.resolve(UPLOADS_DIR, safeBase);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid file path outside upload directory.');
  }
  return resolved;
}

export function validateUploadedFile(
  originalName: string,
  mimeType: string,
  size: number
): FileFormat {
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported file format "${ext || 'unknown'}". Only PDF, DOCX, and TXT files are accepted.`
    );
  }
  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType) && !mimeType.startsWith('text/')) {
    throw new Error(`Invalid MIME type "${mimeType}" for file "${originalName}".`);
  }
  if (size <= 0) {
    throw new Error(`File "${originalName}" is empty (0 bytes).`);
  }
  if (size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File "${originalName}" exceeds the 25 MB upload limit (${(size / (1024 * 1024)).toFixed(1)} MB).`
    );
  }
  return ext.slice(1) as FileFormat;
}

/**
 * Extracts text page-by-page from a PDF buffer using pdfjs-dist, preserving
 * exact page metadata and catching password-protected or corrupted PDFs.
 */
async function extractPdfPages(filePath: string): Promise<ExtractedPage[]> {
  const dataBuffer = await fs.readFile(filePath);
  const uint8Array = new Uint8Array(dataBuffer);

  let pdfDoc: pdfjsLib.PDFDocumentProxy;
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: uint8Array,
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });
    pdfDoc = await loadingTask.promise;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const name = err instanceof Error ? err.name : '';
    if (name === 'PasswordException' || /password/i.test(message)) {
      throw new Error(
        'This PDF is password-protected or encrypted. Please upload an unlocked PDF.'
      );
    }
    throw new Error(
      `Unable to parse PDF file. It may be corrupted or malformed (${message}).`
    );
  }

  const pages: ExtractedPage[] = [];
  const numPages = pdfDoc.numPages;

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Reconstruct readable lines by tracking Y-coordinate changes across PDF text items
    const items = textContent.items as Array<{
      str?: string;
      transform?: number[];
      hasEOL?: boolean;
    }>;

    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of items) {
      const str = item.str ?? '';
      const y = item.transform ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = str;
      } else {
        currentLine += currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')
          ? ` ${str}`
          : str;
      }
      if (item.hasEOL) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = '';
      }
      if (y !== null) lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    const rawText = lines.join('\n');
    const cleanedText = cleanExtractedText(rawText);

    if (cleanedText.length > 0) {
      pages.push({
        pageNumber: pageNum,
        sectionTitle: `Page ${pageNum}`,
        rawText,
        cleanedText,
      });
    }
  }

  await pdfDoc.cleanup();

  if (pages.length === 0) {
    throw new Error(
      'No extractable text found in this PDF. It appears to be empty or image-only (scanned without OCR).'
    );
  }

  return pages;
}

/**
 * Extracts structured sections from a DOCX document using mammoth,
 * preserving headings as section titles for citation traceability.
 */
async function extractDocxSections(filePath: string): Promise<ExtractedPage[]> {
  const buffer = await fs.readFile(filePath);
  if (buffer.length === 0) {
    throw new Error('The DOCX file is empty.');
  }

  let htmlResult: { value: string };
  try {
    htmlResult = await mammoth.convertToHtml({ buffer });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to read DOCX document. The archive may be corrupted (${message}).`);
  }

  const html = htmlResult.value;
  // Parse headings (h1-h4) and paragraphs into logical sections
  const blockRegex = /<(h[1-4]|p|li)[^>]*>([\s\S]*?)<\/\1>/gi;
  const sections: ExtractedPage[] = [];
  let currentTitle = 'Document Overview';
  let currentParagraphs: string[] = [];
  let sectionIndex = 1;

  const stripTags = (s: string) =>
    s
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const text = stripTags(match[2]);
    if (!text) continue;

    if (tag.startsWith('h')) {
      if (currentParagraphs.length > 0) {
        const rawText = currentParagraphs.join('\n\n');
        sections.push({
          pageNumber: sectionIndex++,
          sectionTitle: currentTitle,
          rawText,
          cleanedText: cleanExtractedText(rawText),
        });
        currentParagraphs = [];
      }
      currentTitle = text;
    } else {
      currentParagraphs.push(text);
    }
  }

  if (currentParagraphs.length > 0) {
    const rawText = currentParagraphs.join('\n\n');
    sections.push({
      pageNumber: sectionIndex++,
      sectionTitle: currentTitle,
      rawText,
      cleanedText: cleanExtractedText(rawText),
    });
  }

  // Fallback to raw text extraction if HTML structure yielded nothing
  if (sections.length === 0) {
    const raw = await mammoth.extractRawText({ buffer });
    const cleaned = cleanExtractedText(raw.value);
    if (!cleaned) {
      throw new Error('No readable text found inside the DOCX file.');
    }
    return segmentPlainTextIntoSections(cleaned);
  }

  return sections;
}

/**
 * Segments plain text (TXT) into logical sections using Markdown/heading patterns
 * or balanced paragraph groups so citations reference concrete sections.
 */
function segmentPlainTextIntoSections(text: string): ExtractedPage[] {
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

  // If the entire file is one huge section, split into readable ~1800-char sections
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

async function extractTxtSections(filePath: string): Promise<ExtractedPage[]> {
  const buf = await fs.readFile(filePath);
  if (buf.length === 0) {
    throw new Error('The text file is empty.');
  }
  // Detect UTF-8 validity; fallback to latin1 if needed
  let text = buf.toString('utf8');
  if (text.includes('\uFFFD')) {
    text = buf.toString('latin1');
  }
  return segmentPlainTextIntoSections(text);
}

export async function extractDocumentPages(
  filePath: string,
  fileFormat: FileFormat
): Promise<ExtractedPage[]> {
  switch (fileFormat) {
    case 'pdf':
      return extractPdfPages(filePath);
    case 'docx':
      return extractDocxSections(filePath);
    case 'txt':
      return extractTxtSections(filePath);
    default:
      throw new Error(`Unsupported file format: ${fileFormat}`);
  }
}
