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

export interface ExtractedPage {
  pageNumber: number;
  sectionTitle: string;
  rawText: string;
  cleanedText: string;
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

export interface DashboardPayload {
  stats: {
    totalDocuments: number;
    readyDocuments: number;
    processingDocuments: number;
    errorDocuments: number;
    totalChunks: number;
    totalPages: number;
    totalWords: number;
    totalQueries: number;
  };
  documents: DocumentRecord[];
  activity: ActivityLogRecord[];
}

export interface ComparisonMatrixRow {
  criterion: string;
  documentFindings: Array<{
    documentName: string;
    finding: string;
    citationRef: string;
  }>;
  synthesis: string;
}

export interface ComparisonResult {
  question: string;
  documents: Array<{ id: string; name: string; fileFormat: string }>;
  executiveSummary: string;
  similarities: string[];
  differences: string[];
  commonConcepts: string[];
  contradictions: string[];
  methodologyDifferences: string[];
  keyFindingsAndFigures: string[];
  comparisonTable: ComparisonMatrixRow[];
  citations: CitationItem[];
  latencyMs: number;
}

export interface SectionSummaryItem {
  heading: string;
  pageReference: string;
  summary: string;
  keyPoints: string[];
}

export interface SummarizationResult {
  documentId: string;
  documentName: string;
  fileFormat: string;
  mode: SummaryMode;
  overview: string;
  keyFindings: string[];
  majorConcepts: string[];
  numericalAndTechnicalDetails: string[];
  sectionSummaries: SectionSummaryItem[];
  sourcePages: number[];
  strategyUsed: 'single-pass' | 'hierarchical-map-reduce';
  latencyMs: number;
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
