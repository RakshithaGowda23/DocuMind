import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  FolderUp,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { DocumentPageViewerModal } from '../components/DocumentPageViewerModal.tsx';
import {
  deleteDocument,
  extractErrorMessage,
  fetchDocuments,
  loadSampleDocuments,
  uploadDocuments,
} from '../services/api.ts';
import type { DocumentRecord } from '../types/api.ts';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | 'pdf' | 'docx' | 'txt'>('all');
  const [chunkSize, setChunkSize] = useState<number>(900);
  const [chunkOverlap, setChunkOverlap] = useState<number>(160);
  const [uploadReport, setUploadReport] = useState<
    Array<{ filename: string; status: 'ready' | 'error'; error?: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [viewerDocId, setViewerDocId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadList = async () => {
    setLoading(true);
    try {
      const docs = await fetchDocuments();
      setDocuments(docs);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load uploaded documents.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  const handleFiles = async (fileList: FileList | File[]) => {
    const selected = Array.from(fileList);
    if (selected.length === 0) return;

    setUploading(true);
    setError(null);
    setUploadReport([]);

    try {
      const res = await uploadDocuments(selected, { chunkSize, chunkOverlap });
      setUploadReport(
        res.results.map((r) => ({
          filename: r.filename,
          status: r.status,
          error: r.error,
        }))
      );
      await loadList();
    } catch (err) {
      setError(extractErrorMessage(err, 'Document upload failed.'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleLoadSamples = async () => {
    setLoadingSamples(true);
    setError(null);
    try {
      await loadSampleDocuments();
      await loadList();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sample corpus.'));
    } finally {
      setLoadingSamples(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setError(null);
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete document.'));
    }
  };

  const filteredDocs = documents.filter((d) => {
    const matchesSearch = d.originalName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFormat = formatFilter === 'all' || d.fileFormat === formatFilter;
    return matchesSearch && matchesFormat;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Document Repository &amp; NLP Indexing
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upload PDF, DOCX, or TXT files to run text extraction, lemmatization, chunking, and
            semantic embedding.
          </p>
        </div>
        <button
          type="button"
          disabled={loadingSamples || uploading}
          onClick={handleLoadSamples}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Sparkles className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
          <span>{loadingSamples ? 'Indexing Samples...' : 'Load Sample Corpus'}</span>
        </button>
      </div>

      {/* Upload Dropzone + Chunking Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
            dragActive
              ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
              : 'border-slate-300 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-950/50'
          }`}
        >
          <FolderUp className="h-8 w-8 text-blue-700 dark:text-blue-400" />
          <p className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {uploading ? 'Extracting text and generating embeddings...' : 'Drag and drop files here'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Supported formats: PDF, DOCX, TXT · Up to 10 files per batch · Maximum 25 MB per file
          </p>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Processing...' : 'Browse Files'}</span>
          </button>
        </div>

        {/* Configurable Chunking Parameters */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
          <span className="font-medium text-slate-600 dark:text-slate-400">
            Chunking Configuration (Recursive Character Splitter)
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span>Chunk Size:</span>
              <select
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value={500}>500 chars</option>
                <option value={900}>900 chars (Default)</option>
                <option value={1400}>1,400 chars</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span>Overlap:</span>
              <select
                value={chunkOverlap}
                onChange={(e) => setChunkOverlap(Number(e.target.value))}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value={90}>90 chars</option>
                <option value={160}>160 chars (Default)</option>
                <option value={250}>250 chars</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {uploadReport.length > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Batch Upload Results
          </div>
          {uploadReport.map((item, idx) => (
            <div
              key={`${item.filename}-${idx}`}
              className="flex items-center justify-between gap-3 text-xs"
            >
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {item.filename}
              </span>
              {item.status === 'ready' ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Indexed successfully
                </span>
              ) : (
                <span className="text-red-600 dark:text-red-400">{item.error}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Document List */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div className="relative max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter documents..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['all', 'pdf', 'docx', 'txt'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`rounded-md px-3 py-1 text-xs font-medium uppercase transition-colors ${
                  formatFilter === fmt
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-6">
            <div className="h-10 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            <div className="h-10 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              No matching documents
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Upload files above or load the sample corpus to begin indexing.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Filename</th>
                  <th className="px-4 py-3 font-medium">Format · Size</th>
                  <th className="px-4 py-3 text-right font-medium">Pages / Sec</th>
                  <th className="px-4 py-3 text-right font-medium">Words</th>
                  <th className="px-4 py-3 text-right font-medium">Chunks</th>
                  <th className="px-4 py-3 font-medium">Top NLP Keywords</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredDocs.map((doc) => (
                  <tr
                    key={doc.id}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {doc.originalName}
                      </div>
                      {doc.errorMessage && (
                        <div className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                          {doc.errorMessage}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {doc.fileFormat.toUpperCase()} · {formatBytes(doc.fileSize)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {doc.pageCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {doc.wordCount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {doc.chunkCount}
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {doc.nlpSummary?.topKeywords
                        .slice(0, 4)
                        .map((k) => k.term)
                        .join(' · ') || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {doc.status === 'ready' && (
                          <button
                            type="button"
                            onClick={() => setViewerDocId(doc.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Eye className="h-3 w-3" />
                            Inspect
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(doc.id)}
                          aria-label={`Delete ${doc.originalName}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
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

      <DocumentPageViewerModal
        documentId={viewerDocId}
        onClose={() => setViewerDocId(null)}
      />
    </div>
  );
}
