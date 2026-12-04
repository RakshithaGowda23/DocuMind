# DocuMind – RAG-Based Intelligent Document Question-Answering and Analysis System

DocuMind is a dual-mode NLP and Retrieval-Augmented Generation (RAG) web platform for ingesting multi-format documents (`PDF`, `DOCX`, `TXT`), executing real NLP preprocessing, querying documents with verifiable page/section citations, comparing multiple documents, generating summaries, and benchmarking retrieval quality.

## Dual-Mode Deployment Architecture

DocuMind runs seamlessly in **two environments**:

1. **GitHub Pages (100% Static Browser-Native Mode)**
   - GitHub Pages only serves static files and cannot execute Node.js or Python backends.
   - When hosted on GitHub Pages, DocuMind automatically detects that `/api/health` is absent and runs its **Browser-Native NLP & RAG Engine** (`src/services/browserRagEngine.ts`):
     - Extracts text directly in the browser from **PDF** (`pdfjs-dist` with local bundled worker), **DOCX** (`mammoth`), and **TXT**.
     - Runs Unicode normalization, sentence segmentation, tokenization, stop-word filtering, morphological lemmatization, recursive chunking, and TF-IDF cosine retrieval.
     - Persists uploaded documents, pages, chunks, chat history, and evaluation results locally in browser **IndexedDB**.
     - Provides grounded extractive Q&A with `[Source N]` citations, page viewer highlighting, structural comparison matrices, extractive summaries, and the 6-query evaluation benchmark.
   - Uses `HashRouter` and relative Vite base (`base: './'`) so all routes and assets work on `https://<username>.github.io/<repo>/`.

2. **Full-Stack Server Mode (Express + SQLite + Gemini API)**
   - When run via `npm run dev` / `npm start` (or when `VITE_API_BASE_URL` points to a hosted backend on Render, Railway, or Cloud Run):
     - Uses Express (`server.ts`), SQLite (`data/documind.db`), dense `gemini-embedding-2` vectors, and `gemini-4-hydrogen` LLM synthesis.

## Deploying to GitHub Pages

1. Push this repository to GitHub on the `main` branch.
2. In your GitHub repository, go to **Settings > Pages**.
3. Under **Build and deployment > Source**, select **GitHub Actions**.
4. The included `.github/workflows/deploy.yml` workflow will automatically build `dist/` and publish it to GitHub Pages.
5. *(Optional)* If you also host the Node backend externally (e.g., on Render or Cloud Run), set `VITE_API_BASE_URL` in GitHub **Settings > Secrets and variables > Actions > Variables** to your backend URL and set `ALLOWED_ORIGIN` on the backend to your `https://<username>.github.io` origin.

## Running Full-Stack Locally

```bash
npm install
# Set GEMINI_API_KEY in .env
npm run dev
```

For production full-stack build & start:

```bash
npm run build
npm start
```
