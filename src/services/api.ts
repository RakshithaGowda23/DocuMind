import axios from 'axios';
import type {
  ChatMessageRecord,
  ComparisonResult,
  DashboardPayload,
  DocumentRecord,
  EvaluationRunSummary,
  ExtractedPage,
  RetrievalMode,
  SummarizationResult,
  SummaryMode,
} from '../types/api.ts';
import {
  browserAskQuestion,
  browserClearChat,
  browserCompareDocuments,
  browserDeleteDocument,
  browserGetChatHistory,
  browserGetDashboard,
  browserGetDocumentDetails,
  browserGetLatestEvaluation,
  browserListDocuments,
  browserLoadSampleDocuments,
  browserRunEvaluation,
  browserSummarizeDocument,
  browserUploadDocuments,
} from './browserRagEngine.ts';

const customApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const resolvedBaseUrl = customApiBase
  ? `${customApiBase.replace(/\/$/, '')}/api`
  : '/api';

const apiClient = axios.create({
  baseURL: resolvedBaseUrl,
  timeout: 180000,
});

let backendDetectionPromise: Promise<boolean> | null = null;

export async function isBackendAvailable(): Promise<boolean> {
  if (!backendDetectionPromise) {
    backendDetectionPromise = apiClient
      .get<{ status?: string; service?: string }>('/health', { timeout: 2500 })
      .then((res) => res.status === 200 && res.data?.service === 'DocuMind RAG Engine')
      .catch(() => false);
  }
  return backendDetectionPromise;
}

export function extractErrorMessage(err: unknown, fallback = 'Request failed.'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = err.response?.data?.error;
    if (typeof serverMsg === 'string' && serverMsg.trim()) {
      return serverMsg;
    }
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export async function fetchDashboard(): Promise<DashboardPayload> {
  if (!(await isBackendAvailable())) return browserGetDashboard();
  const { data } = await apiClient.get<DashboardPayload>('/dashboard');
  return data;
}

export async function fetchDocuments(): Promise<DocumentRecord[]> {
  if (!(await isBackendAvailable())) return browserListDocuments();
  const { data } = await apiClient.get<{ documents: DocumentRecord[] }>('/documents');
  return data.documents;
}

export async function fetchDocumentDetails(
  documentId: string
): Promise<{ document: DocumentRecord; pages: ExtractedPage[] }> {
  if (!(await isBackendAvailable())) return browserGetDocumentDetails(documentId);
  const { data } = await apiClient.get<{ document: DocumentRecord; pages: ExtractedPage[] }>(
    `/documents/${encodeURIComponent(documentId)}`
  );
  return data;
}

export async function uploadDocuments(
  files: File[],
  options?: { chunkSize?: number; chunkOverlap?: number }
): Promise<{
  results: Array<{
    filename: string;
    status: 'ready' | 'error';
    document?: DocumentRecord;
    error?: string;
  }>;
}> {
  if (!(await isBackendAvailable())) {
    return browserUploadDocuments(files, options);
  }

  const formData = new FormData();
  for (const f of files) {
    formData.append('files', f);
  }
  if (options?.chunkSize) formData.append('chunkSize', String(options.chunkSize));
  if (options?.chunkOverlap) formData.append('chunkOverlap', String(options.chunkOverlap));

  const { data } = await apiClient.post('/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function loadSampleDocuments(): Promise<{
  loadedCount: number;
  skippedCount: number;
  loaded: DocumentRecord[];
  skipped: string[];
}> {
  if (!(await isBackendAvailable())) return browserLoadSampleDocuments();
  const { data } = await apiClient.post('/documents/load-samples');
  return data;
}

export async function deleteDocument(documentId: string): Promise<void> {
  if (!(await isBackendAvailable())) return browserDeleteDocument(documentId);
  await apiClient.delete(`/documents/${encodeURIComponent(documentId)}`);
}

export async function fetchChatHistory(): Promise<ChatMessageRecord[]> {
  if (!(await isBackendAvailable())) return browserGetChatHistory();
  const { data } = await apiClient.get<{ messages: ChatMessageRecord[] }>('/chat/history');
  return data.messages;
}

export async function askQuestion(params: {
  question: string;
  documentIds: string[];
  retrievalMode: RetrievalMode;
}): Promise<{
  userMessage: ChatMessageRecord;
  assistantMessage: ChatMessageRecord;
  retrievalLatencyMs: number;
}> {
  if (!(await isBackendAvailable())) return browserAskQuestion(params);
  const { data } = await apiClient.post('/chat/ask', params);
  return data;
}

export async function clearChat(): Promise<void> {
  if (!(await isBackendAvailable())) return browserClearChat();
  await apiClient.delete('/chat/history');
}

export async function compareDocumentsApi(params: {
  documentIds: string[];
  question: string;
}): Promise<ComparisonResult> {
  if (!(await isBackendAvailable())) return browserCompareDocuments(params);
  const { data } = await apiClient.post<ComparisonResult>('/compare', params);
  return data;
}

export async function summarizeDocumentApi(params: {
  documentId: string;
  mode: SummaryMode;
}): Promise<SummarizationResult> {
  if (!(await isBackendAvailable())) return browserSummarizeDocument(params);
  const { data } = await apiClient.post<SummarizationResult>('/summarize', params);
  return data;
}

export async function fetchLatestEvaluation(): Promise<EvaluationRunSummary | null> {
  if (!(await isBackendAvailable())) return browserGetLatestEvaluation();
  const { data } = await apiClient.get<{ evaluation: EvaluationRunSummary | null }>(
    '/evaluation/latest'
  );
  return data.evaluation;
}

export async function runEvaluationApi(): Promise<EvaluationRunSummary> {
  if (!(await isBackendAvailable())) return browserRunEvaluation();
  const { data } = await apiClient.post<{ evaluation: EvaluationRunSummary }>(
    '/evaluation/run'
  );
  return data.evaluation;
}
