import {
  AlertCircle,
  Check,
  Copy,
  FileCheck2,
  Loader2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  extractErrorMessage,
  fetchDocuments,
  summarizeDocumentApi,
} from '../services/api.ts';
import type { DocumentRecord, SummarizationResult, SummaryMode } from '../types/api.ts';

export function SummarizePage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [mode, setMode] = useState<SummaryMode>('detailed');
  const [summary, setSummary] = useState<SummarizationResult | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDocuments()
      .then((docs) => {
        const ready = docs.filter((d) => d.status === 'ready');
        setDocuments(ready);
        if (ready.length > 0) setSelectedDocId(ready[0].id);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load documents.')))
      .finally(() => setLoadingDocs(false));
  }, []);

  const handleGenerate = async () => {
    if (!selectedDocId) {
      setError('Please select a document first.');
      return;
    }
    setGenerating(true);
    setError(null);
    setCopied(false);

    try {
      const data = await summarizeDocumentApi({ documentId: selectedDocId, mode });
      setSummary(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate document summary.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!summary) return;
    const textParts = [
      `${summary.documentName} — ${summary.mode.toUpperCase()} SUMMARY`,
      '',
      'OVERVIEW',
      summary.overview,
      '',
      'KEY FINDINGS',
      ...summary.keyFindings.map((f) => `- ${f}`),
      '',
      'MAJOR CONCEPTS',
      ...summary.majorConcepts.map((c) => `- ${c}`),
      '',
      'NUMERICAL & TECHNICAL DETAILS',
      ...summary.numericalAndTechnicalDetails.map((n) => `- ${n}`),
      '',
      'SECTION SUMMARIES',
      ...summary.sectionSummaries.flatMap((s) => [
        `## ${s.heading} (${s.pageReference})`,
        s.summary,
        ...s.keyPoints.map((kp) => `  * ${kp}`),
        '',
      ]),
    ].join('\n');

    await navigator.clipboard.writeText(textParts);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Automatic Document Summarization
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate Short, Detailed, or Section-wise summaries with hierarchical map-reduce synthesis
          and preserved page references.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        {loadingDocs ? (
          <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        ) : documents.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            No processed documents available.{' '}
            <Link to="/documents" className="font-medium text-blue-700 underline dark:text-blue-400">
              Upload a document or load sample files
            </Link>
            .
          </div>
        ) : (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <div className="flex-1">
              <label
                htmlFor="summary-doc"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Select Document
              </label>
              <select
                id="summary-doc"
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.originalName} ({doc.fileFormat.toUpperCase()} · {doc.pageCount}{' '}
                    {doc.fileFormat === 'pdf' ? 'pages' : 'sections'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Summary Mode
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    { id: 'short', label: 'Short' },
                    { id: 'detailed', label: 'Detailed' },
                    { id: 'section', label: 'Section-wise' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                      mode === item.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={generating || !selectedDocId}
              onClick={handleGenerate}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileCheck2 className="h-4 w-4" />
              )}
              <span>{generating ? 'Summarizing...' : 'Generate Summary'}</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {summary && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {summary.documentName}
                </h3>
                <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Mode: {summary.mode} · Strategy: {summary.strategyUsed} ·{' '}
                  {(summary.latencyMs / 1000).toFixed(2)}s
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Overview
              </h4>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {summary.overview}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Key Findings
              </h4>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {summary.keyFindings.map((item, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-mono text-blue-700 dark:text-blue-400">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Major Concepts
              </h4>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {summary.majorConcepts.map((item, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-mono text-blue-700 dark:text-blue-400">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Numerical &amp; Technical Details
              </h4>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {summary.numericalAndTechnicalDetails.map((item, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-mono text-blue-700 dark:text-blue-400">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Section-wise Breakdown */}
          {summary.sectionSummaries.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Section-wise Breakdown ({summary.sectionSummaries.length})
              </h3>
              <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                {summary.sectionSummaries.map((sec, idx) => (
                  <div key={idx} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {sec.heading}
                      </h4>
                      <span className="font-mono text-xs text-blue-700 dark:text-blue-400">
                        {sec.pageReference}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {sec.summary}
                    </p>
                    {sec.keyPoints.length > 0 && (
                      <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                        {sec.keyPoints.map((pt, j) => (
                          <li key={j} className="flex gap-2">
                            <span className="font-mono text-slate-400">–</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
