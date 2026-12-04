import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MessageSquareText,
  Send,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DocumentPageViewerModal } from '../components/DocumentPageViewerModal.tsx';
import {
  askQuestion,
  clearChat,
  extractErrorMessage,
  fetchChatHistory,
  fetchDocuments,
} from '../services/api.ts';
import type {
  ChatMessageRecord,
  CitationItem,
  DocumentRecord,
  RetrievalMode,
} from '../types/api.ts';

export function ChatPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [retrievalMode, setRetrievalMode] = useState<RetrievalMode>('hybrid');
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCitations, setExpandedCitations] = useState<Record<string, boolean>>({});
  const [viewerState, setViewerState] = useState<{
    documentId: string;
    pageNumber: number;
    passage: string;
  } | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    Promise.all([fetchDocuments(), fetchChatHistory()])
      .then(([docs, history]) => {
        setDocuments(docs.filter((d) => d.status === 'ready'));
        setMessages(history);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load chat workspace.')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const toggleDocSelection = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCitationExpand = (key: string) => {
    setExpandedCitations((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    setQuestion('');

    try {
      const res = await askQuestion({
        question: trimmed,
        documentIds: selectedDocIds,
        retrievalMode,
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate answer.'));
      setQuestion(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await clearChat();
      setMessages([]);
      setError(null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to clear conversation.'));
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
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Configuration Panel */}
      <aside className="space-y-5 lg:col-span-4 xl:col-span-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Retrieval Strategy
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Choose how chunks are ranked from the index.
          </p>

          <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['hybrid', 'semantic', 'tfidf'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setRetrievalMode(mode)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  retrievalMode === mode
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {mode === 'tfidf' ? 'TF-IDF' : mode === 'semantic' ? 'Semantic' : 'Hybrid'}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Document Scope
            </h2>
            {selectedDocIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedDocIds([])}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                All Docs
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {selectedDocIds.length === 0
              ? 'Querying all indexed documents.'
              : `Filtering to ${selectedDocIds.length} selected document(s).`}
          </p>

          <div className="mt-3 max-h-[300px] space-y-2 overflow-y-auto pr-1">
            {documents.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                No ready documents found.{' '}
                <Link to="/documents" className="font-medium text-blue-700 underline dark:text-blue-400">
                  Upload files
                </Link>{' '}
                first.
              </div>
            ) : (
              documents.map((doc) => {
                const checked = selectedDocIds.includes(doc.id);
                return (
                  <label
                    key={doc.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                      checked
                        ? 'border-blue-600 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDocSelection(doc.id)}
                      className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {doc.originalName}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {doc.fileFormat.toUpperCase()} · {doc.pageCount}{' '}
                        {doc.fileFormat === 'pdf' ? 'pg' : 'sec'}
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Main Chat Container */}
      <section className="flex min-h-[640px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8 xl:col-span-9 dark:border-slate-800 dark:bg-slate-900">
        {/* Chat Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Context-Aware Document Q&amp;A
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Answers are strictly grounded in retrieved passages with verifiable references.
            </p>
          </div>
          <button
            type="button"
            disabled={messages.length === 0 || sending}
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Chat</span>
          </button>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {loading ? (
            <div className="space-y-4 py-8">
              <div className="h-12 w-2/3 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-24 w-4/5 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center text-center">
              <MessageSquareText className="h-10 w-10 text-slate-300 dark:text-slate-700" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Ask a question about your documents
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                DocuMind embeds your question, retrieves the most relevant passages, and synthesizes
                a cited answer. Follow-up questions automatically preserve recent context.
              </p>
              {documents.length > 0 && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {[
                    'Summarize the core requirements and key findings across these documents.',
                    'What specific numbers, percentages, or timelines are mentioned?',
                    'How are security or risk controls specified?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setQuestion(prompt)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-blue-700"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-3xl rounded-xl px-5 py-3.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-700 text-white dark:bg-blue-600'
                      : 'w-full border border-slate-200 bg-slate-50/70 text-slate-900 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-4 text-[11px] opacity-75">
                    <span className="font-semibold">
                      {msg.role === 'user' ? 'You' : 'DocuMind Assistant'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {msg.role === 'assistant' && msg.latencyMs
                        ? `${msg.retrievalMode.toUpperCase()} · ${(msg.latencyMs / 1000).toFixed(2)}s`
                        : new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                    </span>
                  </div>

                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {/* Grounded Source References */}
                  {msg.role === 'assistant' && msg.citations.length > 0 && (
                    <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <BookOpen className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                        <span>Source References ({msg.citations.length})</span>
                      </div>

                      <div className="mt-2.5 space-y-2">
                        {msg.citations.map((cit) => {
                          const expandKey = `${msg.id}-${cit.chunkId}`;
                          const isExpanded = Boolean(expandedCitations[expandKey]);
                          const locationText =
                            cit.fileFormat === 'pdf'
                              ? `Page ${cit.pageNumber}`
                              : `${cit.sectionTitle} · Part ${cit.pageNumber}`;

                          return (
                            <div
                              key={expandKey}
                              className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                                    [Source {cit.citationIndex}]
                                  </span>
                                  <span className="ml-2 font-medium text-slate-900 dark:text-slate-100">
                                    {cit.filename}
                                  </span>
                                  <span className="mx-1.5 text-slate-400">·</span>
                                  <span className="text-slate-600 dark:text-slate-400">
                                    {locationText}
                                  </span>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                    Sem {cit.similarityScore.toFixed(2)} · TF-IDF{' '}
                                    {cit.tfidfScore.toFixed(2)}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => openCitation(cit)}
                                    className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                                  >
                                    <span>View Page</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => toggleCitationExpand(expandKey)}
                                    aria-label="Toggle supporting passage"
                                    className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>

                              {isExpanded && (
                                <p className="mt-2.5 whitespace-pre-wrap border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                                  {cit.passage}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-blue-700 dark:text-blue-400" />
              <span>Retrieving matching passages and synthesizing grounded answer...</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mx-6 mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 p-4 dark:border-slate-800"
        >
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={sending}
              placeholder="Ask a question grounded in your uploaded documents..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!question.trim() || sending}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Send className="h-4 w-4" />
              <span>Ask</span>
            </button>
          </div>
        </form>
      </section>

      <DocumentPageViewerModal
        documentId={viewerState?.documentId ?? null}
        initialPage={viewerState?.pageNumber ?? 1}
        highlightPassage={viewerState?.passage}
        onClose={() => setViewerState(null)}
      />
    </div>
  );
}
