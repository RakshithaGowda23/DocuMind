## DocuMind – RAG-Based Intelligent Document Question-Answering and Analysis System

DocuMind is a dual-mode NLP and Retrieval-Augmented Generation (RAG) web application designed to simplify document analysis and information retrieval. It allows users to upload PDF, DOCX, and TXT files, extract and process their content, and ask questions based on the uploaded documents. The system combines traditional NLP techniques with semantic retrieval to identify relevant information and generate answers supported by source citations.

### Key Features

- **Multi-Format Document Upload:** Supports PDF, DOCX, and TXT files, with automatic text extraction and document processing.
- **NLP Preprocessing:** Applies Unicode normalization, sentence segmentation, tokenization, stop-word removal, and lemmatization to prepare document text for efficient retrieval.
- **Intelligent Text Chunking:** Divides extracted content into smaller, manageable chunks while retaining page and section information for accurate source identification.
- **Document Question-Answering:** Retrieves relevant passages using TF-IDF cosine similarity and semantic retrieval, enabling users to ask questions about document content.
- **Source-Based Answers:** Provides source citations with page or section references, helping users verify answers against the original documents.
- **Document Comparison:** Analyzes multiple documents to identify similarities, differences, and important content variations.
- **Document Summarization:** Generates concise summaries to help users understand lengthy documents quickly.
- **Retrieval Evaluation:** Includes an evaluation module with six predefined queries to assess retrieval performance.
- **Document and Chat Management:** Maintains uploaded documents, extracted content, chat history, and evaluation results using SQLite in server mode or IndexedDB in browser mode.

### Technology Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js
- **Database:** SQLite, IndexedDB
- **Document Processing:** PDF.js, Mammoth
- **NLP and Retrieval:** Text preprocessing, lemmatization, text chunking, TF-IDF, cosine similarity, semantic embeddings
- **AI Integration:** Gemini API for embeddings and language-model-based answer generation in full-stack mode

### Deployment Architecture

DocuMind supports two operating modes:

1. **Browser-Native Mode:** Runs directly on GitHub Pages without requiring a backend. Document processing, TF-IDF retrieval, question-answering, comparison, summarization, and local data storage are handled in the browser.
2. **Full-Stack Mode:** Uses an Express backend, SQLite database, Gemini embeddings, and Gemini-powered answer generation for advanced document analysis.

The system combines traditional NLP methods and modern RAG techniques to make document search, understanding, comparison, and information extraction more accessible and efficient.
