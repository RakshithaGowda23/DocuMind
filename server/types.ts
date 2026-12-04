export type FileFormat = 'pdf' | 'docx' | 'txt';
export type DocumentStatus = 'processing' | 'ready' | 'error';
export type RetrievalMode = 'semantic' | 'tfidf' | 'hybrid';
export type SummaryMode = 'short' | 'detailed' | 'section';

export interface NlpKeyword {
  term: string;
  tfidf: number;
  count: number;
}

export interface NlpAnalysisSummary {
  sentenceCount: number;
  tokenCount: number;
  uniqueLemmaCount: number;
  lexicalDiversity: number;
  avgSentenceLength: number;
  topKeywords: NlpKeyword[];
  sampleTokens: string[];
  sampleLemmas: string[];
}

export interface ExtractedPage {
  pageNumber: number;
  sectionTitle: string;
  rawText: string;
  cleanedText: string;
}

export interface DocumentRecord {
  id: string;
  filename: string;
  originalName: string;
  fileFormat: FileFormat;
  fileSize: number;
  pageCount: number;
  wordCount: number;
  chunkCount: number;
  status: DocumentStatus;
  errorMessage: string | null;
  nlpSummary: NlpAnalysisSummary | null;
  createdAt: string;
}

export interface DocumentChunkInput {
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

export interface StoredChunk extends DocumentChunkInput {
  preprocessedTokens: string[];
  tfVector: Record<string, number>;
  embedding: number[];
}

export interface CitationItem {
  citationIndex: number;
  chunkId: string;
  documentId: string;
  filename: string;
  fileFormat: FileFormat;
  pageNumber: number;
  sectionTitle: string;
  chunkIndex: number;
  passage: string;
  similarityScore: number;
  tfidfScore: number;
}

export interface ChatMessageRecord {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  selectedDocIds: string[];
  retrievalMode: RetrievalMode;
  citations: CitationItem[];
  latencyMs: number | null;
  createdAt: string;
}

export interface ActivityLogRecord {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
}
