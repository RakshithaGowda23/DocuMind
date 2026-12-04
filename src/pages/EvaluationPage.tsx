import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  extractErrorMessage,
  fetchLatestEvaluation,
  runEvaluationApi,
} from '../services/api.ts';
import type { EvaluationRunSummary } from '../types/api.ts';

export function EvaluationPage() {
  const [evaluation, setEvaluation] = useState<EvaluationRunSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLatestEvaluation()
      .then((res) => setEvaluation(res))
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load evaluation data.')))
      .finally(() => setLoading(false));
  }, []);

  const handleRunEvaluation = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await runEvaluationApi();
      setEvaluation(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Benchmark evaluation failed.'));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            NLP &amp; RAG Evaluation Lab
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Compare sparse TF-IDF retrieval against dense Semantic vector retrieval across
            Precision@3, Recall@3, latency, answer faithfulness, and unsupported-question handling.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={handleRunEvaluation}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          <span>{running ? 'Running Benchmark...' : 'Run Live Benchmark'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900" />
      ) : !evaluation ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <FlaskConical className="h-9 w-9 text-blue-700 dark:text-blue-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No evaluation run recorded yet
          </h3>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Click &ldquo;Run Live Benchmark&rdquo; to automatically ingest the sample corpus,
            execute TF-IDF vs Semantic retrieval on all 6 benchmark queries (including an unsupported
            query), and measure real retrieval and faithfulness metrics.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Aggregate Comparison */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Semantic Precision@3
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {(evaluation.aggregates.semantic.avgPrecisionAt3 * 100).toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                TF-IDF: {(evaluation.aggregates.tfidf.avgPrecisionAt3 * 100).toFixed(1)}%
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Semantic Recall@3
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {(evaluation.aggregates.semantic.avgRecallAt3 * 100).toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                TF-IDF: {(evaluation.aggregates.tfidf.avgRecallAt3 * 100).toFixed(1)}%
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Answer Faithfulness
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {(evaluation.aggregates.avgFaithfulness * 100).toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Relevance: {(evaluation.aggregates.avgAnswerRelevance * 100).toFixed(1)}%
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Retrieval Latency (Avg)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {evaluation.aggregates.semantic.avgLatencyMs.toFixed(0)} ms
              </div>
              <div className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                TF-IDF: {evaluation.aggregates.tfidf.avgLatencyMs.toFixed(0)} ms
              </div>
            </div>
          </div>

          {/* Detailed Benchmark Table */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {evaluation.datasetName}
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Run ID: {evaluation.runId.slice(0, 8)} ·{' '}
                  {new Date(evaluation.createdAt).toLocaleString()}
                </p>
              </div>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                Unsupported Refusal:{' '}
                {(evaluation.aggregates.unsupportedHandlingAccuracy * 100).toFixed(0)}%
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Benchmark Query</th>
                    <th className="px-4 py-3 text-right font-medium">TF-IDF P@3 / R@3</th>
                    <th className="px-4 py-3 text-right font-medium">Semantic P@3 / R@3</th>
                    <th className="px-4 py-3 text-right font-medium">Faithfulness</th>
                    <th className="px-5 py-3 text-right font-medium">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {evaluation.questions.map((q) => (
                    <tr key={q.id} className="align-top">
                      <td className="max-w-md px-5 py-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {q.question}
                        </div>
                        <div className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                          <span className="font-semibold">Answer:</span> {q.generatedAnswer}
                        </div>
                        {q.isUnsupported && (
                          <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium">
                            {q.passedUnsupportedCheck ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Correctly refused unsupported query
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                                <XCircle className="h-3.5 w-3.5" />
                                Hallucination risk detected
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        {q.tfidf.precisionAt3.toFixed(2)} / {q.tfidf.recallAt3.toFixed(2)}
                        <div className="text-[11px] text-slate-400">{q.tfidf.latencyMs}ms</div>
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-blue-700 dark:text-blue-400 tabular-nums">
                        {q.semantic.precisionAt3.toFixed(2)} / {q.semantic.recallAt3.toFixed(2)}
                        <div className="text-[11px] text-slate-400">{q.semantic.latencyMs}ms</div>
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        {(q.faithfulness * 100).toFixed(0)}%
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                        {(q.totalLatencyMs / 1000).toFixed(2)}s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
