import { ChevronLeft, ChevronRight, FileText, X } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { extractErrorMessage, fetchDocumentDetails } from '../services/api.ts';
import type { DocumentRecord, ExtractedPage } from '../types/api.ts';

interface DocumentPageViewerModalProps {
  documentId: string | null;
  initialPage?: number;
  highlightPassage?: string;
  onClose: () => void;
}

function renderHighlightedText(text: string, passage?: string) {
  if (!passage || passage.trim().length < 16) {
    return text;
  }

  // Try exact match first, otherwise match a distinctive 48-char core anchor from the passage
  const cleanPassage = passage.trim();
  let matchIndex = text.indexOf(cleanPassage);
  let matchLength = cleanPassage.length;

  if (matchIndex === -1) {
    const midStart = Math.min(40, Math.floor(cleanPassage.length / 4));
    const anchor = cleanPassage.slice(midStart, midStart + 56).trim();
    if (anchor.length >= 16) {
      const idx = text.indexOf(anchor);
      if (idx !== -1) {
        matchIndex = idx;
        matchLength = anchor.length;
      }
    }
  }

  if (matchIndex === -1) {
    return text;
  }

  const before = text.slice(0, matchIndex);
  const highlighted = text.slice(matchIndex, matchIndex + matchLength);
  const after = text.slice(matchIndex + matchLength);

  return (
    <Fragment>
      {before}
      <mark className="rounded bg-blue-100 px-1 py-0.5 text-slate-950 ring-1 ring-blue-300 dark:bg-blue-900/60 dark:text-blue-50 dark:ring-blue-700">
        {highlighted}
      </mark>
      {after}
    </Fragment>
  );
}

export function DocumentPageViewerModal({
  documentId,
  initialPage = 1,
  highlightPassage,
  onClose,
}: DocumentPageViewerModalProps) {
  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [pages, setPages] = useState<ExtractedPage[]>([]);
  const [activePage, setActivePage] = useState<number>(initialPage);
  const [activeTab, setActiveTab] = useState<'reader' | 'nlp'>('reader');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActivePage(initialPage);
    setActiveTab('reader');

    fetchDocumentDetails(documentId)
      .then((res) => {
        if (cancelled) return;
        setDoc(res.document);
        setPages(res.pages);
        if (res.pages.length > 0) {
          const exists = res.pages.some((p) => p.pageNumber === initialPage);
          setActivePage(exists ? initialPage : res.pages[0].pageNumber);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(extractErrorMessage(err, 'Failed to load document pages.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [documentId, initialPage]);

  if (!documentId) return null;

  const currentPageObj = pages.find((p) => p.pageNumber === activePage) ?? pages[0];
  const currentIdx = pages.findIndex((p) => p.pageNumber === activePage);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Document Source Viewer"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <FileText className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
              <h2 className="truncate font-display text-base font-semibold">
                {doc?.originalName ?? 'Loading document...'}
              </h2>
            </div>
            {doc && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {doc.fileFormat.toUpperCase()} · {doc.pageCount}{' '}
                {doc.fileFormat === 'pdf' ? 'pages' : 'sections'} · {doc.wordCount.toLocaleString()}{' '}
                words · {doc.chunkCount} chunks
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('reader')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === 'reader'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Page Reader
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('nlp')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === 'nlp'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                NLP Breakdown
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document viewer"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="space-y-3 py-8">
              <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-32 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {!loading && !error && activeTab === 'reader' && currentPageObj && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {currentPageObj.sectionTitle}
                  <span className="ml-2 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    ({doc?.fileFormat === 'pdf' ? 'Page' : 'Part'} {currentPageObj.pageNumber} of{' '}
                    {pages.length})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIdx <= 0}
                    onClick={() => setActivePage(pages[currentIdx - 1].pageNumber)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={currentIdx >= pages.length - 1}
                    onClick={() => setActivePage(pages[currentIdx + 1].pageNumber)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                {renderHighlightedText(currentPageObj.cleanedText, highlightPassage)}
              </div>
            </div>
          )}

          {!loading && !error && activeTab === 'nlp' && doc?.nlpSummary && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Sentences</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {doc.nlpSummary.sentenceCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Raw Tokens</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {doc.nlpSummary.tokenCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Unique Lemmas</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {doc.nlpSummary.uniqueLemmaCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Lexical Diversity
                  </div>
                  <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {doc.nlpSummary.lexicalDiversity.toFixed(3)}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Top TF-IDF Salient Keywords (Lemmatized)
                </h3>
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Canonical Lemma</th>
                        <th className="px-4 py-2.5 text-right font-medium">Occurrences</th>
                        <th className="px-4 py-2.5 text-right font-medium">TF-IDF Weight</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {doc.nlpSummary.topKeywords.map((kw) => (
                        <tr key={kw.term}>
                          <td className="px-4 py-2 font-mono text-slate-900 dark:text-slate-100">
                            {kw.term}
                          </td>
                          <td className="px-4 py-2 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                            {kw.count}
                          </td>
                          <td className="px-4 py-2 text-right font-mono text-blue-700 dark:text-blue-400 tabular-nums">
                            {kw.tfidf.toFixed(3)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Sample Filtered Tokens
                  </div>
                  <p className="mt-2 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {doc.nlpSummary.sampleTokens.join(' · ')}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Sample Lemmatized Forms
                  </div>
                  <p className="mt-2 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {doc.nlpSummary.sampleLemmas.join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
