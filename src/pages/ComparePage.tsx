import {
  AlertCircle,
  ExternalLink,
  GitCompareArrows,
  Loader2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DocumentPageViewerModal } from '../components/DocumentPageViewerModal.tsx';
import {
  compareDocumentsApi,
  extractErrorMessage,
  fetchDocuments,
} from '../services/api.ts';
import type { CitationItem, ComparisonResult, DocumentRecord } from '../types/api.ts';

const EXAMPLE_QUESTIONS = [
  'What are the main differences between these research papers?',
  'Compare the methodologies used in both documents.',
  'What findings are common across the selected papers?',
  'Identify conflicting statements between these policies.',
  'Which document provides more detailed information about audit and compliance requirements?',
];

export function ComparePage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [question, setQuestion] = useState(EXAMPLE_QUESTIONS[0]);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerState, setViewerState] = useState<{
    documentId: string;
    pageNumber: number;
    passage: string;
  } | null>(null);

  useEffect(() => {
    fetchDocuments()
      .then((docs) => {
        const ready = docs.filter((d) => d.status === 'ready');
        setDocuments(ready);
        if (ready.length >= 2) {
          setSelectedIds([ready[0].id, ready[1].id]);
        }
      })
      .catch((err) => setError(extractErrorMessage(err, 'Failed to fetch documents.')))
      .finally(() => setLoadingDocs(false));
  }, []);

  const toggleDoc = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompare = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedIds.length < 2) {
      setError('Please select at least two indexed documents to compare.');
      return;
    }

    setComparing(true);
    setError(null);
    try {
      const data = await compareDocumentsApi({
        documentIds: selectedIds,
        question,
      });
      setResult(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to run multi-document comparison.'));
    } finally {
      setComparing(false);
    }
  };

  const openCitation = (cit: CitationItem) => {
    setViewerState({
      documentId: cit.documentId,
      pageNumber: cit.pageNumber,
      passage: cit.passage,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Multi-Document Comparison
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Select two or more documents to analyze agreements, contradictions, methodologies, and
          quantitative figures side by side.
        </p>
      </div>

      {/* Controls Card */}
      <form
        onSubmit={handleCompare}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            1. Select Documents to Compare ({selectedIds.length} selected)
          </div>

          {loadingDocs ? (
            <div className="mt-3 h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          ) : documents.length < 2 ? (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              At least two processed documents are required for comparison.{' '}
              <Link to="/documents" className="font-medium text-blue-700 underline dark:text-blue-400">
                Upload documents or load the sample corpus
              </Link>
              .
            </div>
          ) : (
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map((doc) => {
                const checked = selectedIds.includes(doc.id);
                return (
                  <label
                    key={doc.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors ${
                      checked
                        ? 'border-blue-600 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDoc(doc.id)}
                      className="mt-0.5 rounded border-slate-300 text-blue-700"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {doc.originalName}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {doc.fileFormat.toUpperCase()} · {doc.pageCount}{' '}
                        {doc.fileFormat === 'pdf' ? 'pages' : 'sections'}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="compare-question"
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            2. Comparison Question or Analytical Focus
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              id="compare-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Compare the methodologies, metrics, and risk controls across these documents."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={comparing || selectedIds.length < 2}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {comparing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GitCompareArrows className="h-4 w-4" />
              )}
              <span>{comparing ? 'Comparing...' : 'Compare Documents'}</span>
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuestion(q)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-[11px] text-slate-600 transition-colors hover:border-blue-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-blue-700 dark:hover:text-slate-200"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </form>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Structured Comparison Output */}
      {result && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Executive Synthesis
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Completed in {(result.latencyMs / 1000).toFixed(2)}s
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {result.executiveSummary}
            </p>
          </div>

          {/* Comparison Matrix Table */}
          {result.comparisonTable.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Structured Comparison Matrix
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Criterion</th>
                      {result.documents.map((d) => (
                        <th key={d.id} className="px-5 py-3 font-semibold">
                          {d.name}
                        </th>
                      ))}
                      <th className="px-5 py-3 font-semibold">Synthesis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {result.comparisonTable.map((row, idx) => (
                      <tr key={idx} className="align-top">
                        <td className="px-5 py-4 font-semibold text-slate-900 dark:text-slate-100">
                          {row.criterion}
                        </td>
                        {result.documents.map((doc) => {
                          const cell = row.documentFindings.find(
                            (f) =>
                              f.documentName.toLowerCase() === doc.name.toLowerCase() ||
                              f.documentName.toLowerCase().includes(doc.name.toLowerCase())
                          );
                          return (
                            <td
                              key={doc.id}
                              className="px-5 py-4 leading-relaxed text-slate-700 dark:text-slate-300"
                            >
                              <div>{cell?.finding ?? 'Information unavailable in uploaded document.'}</div>
                              {cell?.citationRef && (
                                <div className="mt-1 font-mono text-[11px] text-blue-700 dark:text-blue-400">
                                  {cell.citationRef}
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-5 py-4 leading-relaxed text-slate-600 dark:text-slate-400">
                          {row.synthesis}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Qualitative Breakdown Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { title: 'Similarities', items: result.similarities },
              { title: 'Key Differences', items: result.differences },
              { title: 'Common Concepts', items: result.commonConcepts },
              { title: 'Contradictory Statements', items: result.contradictions },
              { title: 'Methodological Differences', items: result.methodologyDifferences },
              { title: 'Key Findings, Dates & Figures', items: result.keyFindingsAndFigures },
            ].map((section) => (
              <div
                key={section.title}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {section.title}
                </h4>
                {section.items.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    No explicit entries identified in the retrieved sections.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {section.items.map((item, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-mono text-slate-400">·</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {/* Grounded Citations */}
          {result.citations.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Retrieved Source Evidence ({result.citations.length})
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {result.citations.map((cit) => (
                  <div
                    key={cit.chunkId}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                        [Source {cit.citationIndex}]
                      </span>
                      <button
                        type="button"
                        onClick={() => openCitation(cit)}
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        <span>Inspect Page</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                      {cit.filename} ·{' '}
                      {cit.fileFormat === 'pdf' ? `Page ${cit.pageNumber}` : cit.sectionTitle}
                    </div>
                    <p className="mt-2 line-clamp-3 leading-relaxed text-slate-600 dark:text-slate-400">
                      {cit.passage}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <DocumentPageViewerModal
        documentId={viewerState?.documentId ?? null}
        initialPage={viewerState?.pageNumber ?? 1}
        highlightPassage={viewerState?.passage}
        onClose={() => setViewerState(null)}
      />
    </div>
  );
}
