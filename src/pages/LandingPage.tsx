import { ArrowRight, BookOpenCheck, FileText, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import heroWorkspaceImg from '../assets/images/hero_documind_workspace_1795672419173.jpg';
import { BrandMark } from '../components/BrandMark.tsx';
import { useTheme } from '../hooks/useTheme.tsx';

const HERO_IMAGE_PATH = heroWorkspaceImg;

const FEATURES = [
  {
    number: '01',
    title: 'Multi-Format Ingestion & NLP Pipeline',
    description:
      'Extract text page-by-page from PDFs and section-by-section from DOCX and TXT documents. Run Unicode normalization, sentence segmentation, stop-word filtering, morphological lemmatization, and TF-IDF keyword scoring without altering source passages.',
  },
  {
    number: '02',
    title: 'Grounded Context-Aware Q&A',
    description:
      'Query across all documents or filter to specific files using Semantic Vector search, statistical TF-IDF cosine similarity, or weighted Hybrid fusion. Strict delimiter isolation and grounding prompts eliminate fabricated claims.',
  },
  {
    number: '03',
    title: 'Traceable Page & Section Citations',
    description:
      'Every factual claim links directly to its retrieved passage, document filename, and exact PDF page or DOCX/TXT section. Click any citation to inspect the original page with the supporting text highlighted.',
  },
  {
    number: '04',
    title: 'Multi-Document Comparison & Summarization',
    description:
      'Compare two or more documents side by side in a structured matrix highlighting agreements, contradictions, and methodological differences, or synthesize Short, Detailed, and Section-wise hierarchical summaries.',
  },
];

const PIPELINE_STEPS = [
  {
    step: '01',
    name: 'Extraction & Cleaning',
    detail: 'Page-preserving PDF parsing, DOCX heading extraction, and artifact removal.',
  },
  {
    step: '02',
    name: 'NLP Preprocessing',
    detail: 'Sentence segmentation, tokenization, stop-word filtering, and lemmatization.',
  },
  {
    step: '03',
    name: 'Recursive Chunking',
    detail: 'Overlapping boundary-aware chunks retaining document ID and page metadata.',
  },
  {
    step: '04',
    name: 'Dual Indexing',
    detail: 'Dense Gemini Embedding 2 vectors alongside sparse TF-IDF term-weight vectors.',
  },
  {
    step: '05',
    name: 'Grounded Generation',
    detail: 'Top-K retrieval injected into delimited context for cited LLM synthesis.',
  },
];

const STACK_GROUPS = [
  {
    category: 'NLP & Retrieval',
    items: 'TF-IDF Vectorizer · Cosine Similarity · Lemmatization · Recursive Splitter',
  },
  {
    category: 'Embeddings & LLM',
    items: 'Gemini Embedding 2 · Gemini 4 Hydrogen · Strict Grounding Prompts',
  },
  {
    category: 'Document Parsers',
    items: 'PDF.js Page Extractor · Mammoth DOCX Parser · Encoding-Safe TXT Reader',
  },
  {
    category: 'Persistence & UI',
    items: 'SQLite Vector & Metadata Store · React 19 · Tailwind CSS · Axios',
  },
];

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex dark:text-slate-400"
          >
            <a
              href="#features"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
            >
              Features
            </a>
            <a
              href="#architecture"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
            >
              Architecture
            </a>
            <a
              href="#stack"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
            >
              Technology
            </a>
            <Link
              to="/evaluation"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
            >
              Evaluation
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-6 pb-16 pt-12 lg:pb-20 lg:pt-16">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-blue-700 dark:text-blue-400">
              Retrieval-Augmented Generation &amp; NLP System
            </p>
            <h1
              className="mt-4 font-display font-bold tracking-tight text-slate-900 text-balance dark:text-slate-50"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.08 }}
            >
              Interrogate multi-format documents with verifiable page citations.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              DocuMind combines classical NLP preprocessing, TF-IDF statistical scoring, and dense
              semantic vector search to answer questions, compare policies or research papers, and
              generate hierarchical summaries strictly grounded in your uploaded files.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/chat"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                <span>Open AI Assistant</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
              {!imageFailed ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Research workspace desk with technical documents and analytical graphs"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover lg:min-h-[380px]"
                />
              ) : (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 p-8 text-center dark:from-slate-900 dark:to-slate-800">
                  <BookOpenCheck className="h-12 w-12 text-blue-700 dark:text-blue-400" />
                  <p className="mt-3 font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                    DocuMind Evidence Workspace
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4-Column Capability Strip */}
        <div className="mt-14 grid grid-cols-1 gap-6 border-y border-slate-200 py-8 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
          <div>
            <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Ingestion Formats
            </div>
            <div className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              PDF · DOCX · TXT
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Page-level and section-level metadata preserved across every chunk.
            </p>
          </div>
          <div>
            <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Retrieval Paradigms
            </div>
            <div className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Semantic + TF-IDF
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Compare dense embeddings and statistical lexical matching side by side.
            </p>
          </div>
          <div>
            <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Evidence Grounding
            </div>
            <div className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Page Citations
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Interactive source viewer jumps straight to highlighted text passages.
            </p>
          </div>
          <div>
            <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Analysis Modules
            </div>
            <div className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Compare &amp; Summarize
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Cross-document synthesis tables and hierarchical map-reduce summaries.
            </p>
          </div>
        </div>
      </section>

      {/* Feature Overview */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            Built for traceable document analysis
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
            Every workflow links natural-language synthesis back to verifiable passages stored in
            your workspace corpus.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {FEATURES.map((feat) => (
            <div
              key={feat.number}
              className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400">
                {feat.number}.
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {feat.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {feat.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How the RAG System Works */}
      <section
        id="architecture"
        className="border-y border-slate-200 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
              How the RAG pipeline processes your corpus
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              Raw document text is preserved for embeddings and citations while a parallel NLP
              branch tokenizes and lemmatizes content for TF-IDF indexing.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-5">
            {PIPELINE_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                    Step {item.step}
                  </div>
                  <h3 className="mt-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Stack */}
      <section id="stack" className="mx-auto max-w-7xl px-6 py-16">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
              Modular NLP and AI stack
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              Designed cleanly with decoupled extraction, preprocessing, vector indexing, retrieval,
              and generation layers.
            </p>
          </div>
          <Link
            to="/evaluation"
            className="inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400"
          >
            <span>Inspect Retrieval Evaluation Lab</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {STACK_GROUPS.map((row) => (
            <div
              key={row.category}
              className="flex flex-col justify-between gap-2 px-6 py-4 sm:flex-row sm:items-center"
            >
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {row.category}
              </span>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                {row.items}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-10 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400">
            <FileText className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <span>DocuMind — RAG-Based Intelligent Document Question-Answering &amp; Analysis</span>
          </div>
          <div className="flex items-center gap-6 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Link to="/dashboard" className="hover:text-slate-900 dark:hover:text-slate-100">
              Dashboard
            </Link>
            <Link to="/documents" className="hover:text-slate-900 dark:hover:text-slate-100">
              Documents
            </Link>
            <Link to="/chat" className="hover:text-slate-900 dark:hover:text-slate-100">
              AI Chat
            </Link>
            <Link to="/compare" className="hover:text-slate-900 dark:hover:text-slate-100">
              Compare
            </Link>
            <Link to="/summarize" className="hover:text-slate-900 dark:hover:text-slate-100">
              Summarize
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
