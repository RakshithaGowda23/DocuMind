import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Files,
  GitCompareArrows,
  MessageSquareText,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DocumentPageViewerModal } from '../components/DocumentPageViewerModal.tsx';
import {
  deleteDocument,
  extractErrorMessage,
  fetchDashboard,
  loadSampleDocuments,
} from '../services/api.ts';
import type { DashboardPayload } from '../types/api.ts';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerDocId, setViewerDocId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchDashboard();
      setData(payload);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard overview.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLoadSamples = async () => {
    setLoadingSamples(true);
    setError(null);
    try {
      await loadSampleDocuments();
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to ingest sample corpus.'));
    } finally {
      setLoadingSamples(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDocument(id);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete document.'));
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Intro & Sample Loader */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Workspace Overview
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Monitor indexed documents, vector chunks, and recent RAG analysis activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loadingSamples}
            onClick={handleLoadSamples}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
            <span>{loadingSamples ? 'Indexing Samples...' : 'Load Sample Corpus'}</span>
          </button>
          <Link
            to="/documents"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <span>Manage Documents</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Documents
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {loading ? '—' : data?.stats.totalDocuments ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data ? `${data.stats.readyDocuments} indexed · ${data.stats.errorDocuments} errors` : ''}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Vector Chunks
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {loading ? '—' : (data?.stats.totalChunks ?? 0).toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data ? `${data.stats.totalPages} pages / sections` : ''}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Indexed Vocabulary
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {loading ? '—' : (data?.stats.totalWords ?? 0).toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Extracted words across corpus
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            RAG Queries Run
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {loading ? '—' : data?.stats.totalQueries ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Grounded Q&amp;A interactions
          </div>
        </div>
      </div>

      {/* Quick Access Modules */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link
          to="/chat"
          className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
        >
          <div className="flex items-center justify-between">
            <MessageSquareText className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            AI Chat Assistant
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Ask natural-language questions with Semantic, TF-IDF, or Hybrid retrieval and inline
            page citations.
          </p>
        </Link>

        <Link
          to="/compare"
          className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
        >
          <div className="flex items-center justify-between">
            <GitCompareArrows className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Multi-Document Comparison
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Contrast methodologies, findings, and contradictions across two or more uploaded files.
          </p>
        </Link>

        <Link
          to="/summarize"
          className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
        >
          <div className="flex items-center justify-between">
            <FileCheck2 className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Automatic Summarization
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Generate Short, Detailed, or Section-wise hierarchical summaries with preserved metrics.
          </p>
        </Link>
      </div>

      {/* Main Split: Document Table + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Documents Table */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Uploaded Documents
            </h3>
            <Link
              to="/documents"
              className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              View all
            </Link>
          </div>

          {!loading && (!data || data.documents.length === 0) ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <Files className="h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                No documents indexed yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                Upload PDF, DOCX, or TXT files, or load the built-in sample research &amp; policy
                corpus to test the pipeline immediately.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleLoadSamples}
                  disabled={loadingSamples}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {loadingSamples ? 'Loading...' : 'Load Sample Corpus'}
                </button>
                <Link
                  to="/documents"
                  className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600"
                >
                  Upload Files
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Document</th>
                    <th className="px-4 py-3 font-medium">Format</th>
                    <th className="px-4 py-3 text-right font-medium">Pages/Sec</th>
                    <th className="px-4 py-3 text-right font-medium">Chunks</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(data?.documents ?? []).slice(0, 6).map((doc) => (
                    <tr
                      key={doc.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="max-w-[220px] truncate px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {doc.originalName}
                        <span className="ml-2 font-mono text-[11px] font-normal text-slate-400 tabular-nums">
                          {formatBytes(doc.fileSize)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono uppercase text-slate-600 dark:text-slate-400">
                        {doc.fileFormat}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        {doc.pageCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        {doc.chunkCount}
                      </td>
                      <td className="px-4 py-3">
                        {doc.status === 'ready' && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ready
                          </span>
                        )}
                        {doc.status === 'processing' && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                            <Clock className="h-3.5 w-3.5" />
                            Processing
                          </span>
                        )}
                        {doc.status === 'error' && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-red-700 dark:text-red-400">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Error
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {doc.status === 'ready' && (
                            <button
                              type="button"
                              onClick={() => setViewerDocId(doc.id)}
                              title="Inspect document pages and NLP metrics"
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(doc.id)}
                            title="Delete document"
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent Activity
            </h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {(!data || data.activity.length === 0) && (
              <p className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No recent indexing or query events recorded yet.
              </p>
            )}
            {(data?.activity ?? []).map((item) => (
              <div key={item.id} className="px-5 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {item.action}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {new Date(item.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <DocumentPageViewerModal
        documentId={viewerDocId}
        onClose={() => setViewerDocId(null)}
      />
    </div>
  );
}
