import type { NlpAnalysisSummary, NlpKeyword } from '../types.ts';

/**
 * NLP Preprocessing Pipeline Module
 *
 * Implements classical and statistical Natural Language Processing steps
 * without destructively altering the original raw text preserved for semantic
 * transformer embeddings and user-facing citations:
 *
 * 1. Text Normalization: Unicode NFKC normalization, de-hyphenation of wrapped
 *    line breaks, removal of control characters and redundant whitespace.
 * 2. Sentence Segmentation: Abbreviation-aware boundary detection splitting
 *    continuous prose into grammatical sentences.
 * 3. Tokenization & Lowercasing: Word boundary extraction converting tokens to
 *    lowercase canonical form while removing punctuation noise.
 * 4. Stop-Word Filtering: Removal of high-frequency English function words
 *    (articles, prepositions, auxiliary verbs) for keyword salience.
 * 5. Morphological Lemmatization: Irregular dictionary lookup combined with
 *    inflectional suffix reduction (plural nouns, verb tenses, adverbs).
 * 6. TF-IDF Keyword Representation: Computes term frequency (TF) and inverse
 *    document frequency (IDF) weights to identify discriminative terms.
 */

const STOP_WORDS = new Set<string>([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and',
  'any', 'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below',
  'between', 'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing',
  'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has', 'have',
  'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how',
  'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'may', 'me',
  'might', 'more', 'most', 'must', 'my', 'myself', 'no', 'nor', 'not', 'now',
  'of', 'off', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves',
  'out', 'over', 'own', 'same', 'shall', 'she', 'should', 'so', 'some', 'such',
  'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there',
  'these', 'they', 'this', 'those', 'through', 'to', 'too', 'under', 'until',
  'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while',
  'who', 'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours',
  'yourself', 'yourselves', 'also', 'however', 'therefore', 'thus', 'within',
  'across', 'among', 'using', 'used', 'based', 'per', 'via', 'et', 'al', 'eg', 'ie'
]);

const IRREGULAR_LEMMAS: Record<string, string> = {
  analyses: 'analysis',
  axes: 'axis',
  better: 'good',
  best: 'good',
  built: 'build',
  children: 'child',
  corpora: 'corpus',
  criteria: 'criterion',
  data: 'datum',
  driven: 'drive',
  feet: 'foot',
  fewer: 'few',
  found: 'find',
  gave: 'give',
  given: 'give',
  indices: 'index',
  led: 'lead',
  made: 'make',
  matrices: 'matrix',
  men: 'man',
  mice: 'mouse',
  paid: 'pay',
  people: 'person',
  phenomena: 'phenomenon',
  ran: 'run',
  said: 'say',
  saw: 'see',
  seen: 'see',
  sent: 'send',
  shown: 'show',
  studies: 'study',
  studied: 'study',
  taken: 'take',
  teeth: 'tooth',
  thought: 'think',
  told: 'tell',
  took: 'take',
  understood: 'understand',
  women: 'woman',
  written: 'write',
  wrote: 'write',
  vertices: 'vertex',
};

const ABBREVIATIONS = new Set([
  'dr.', 'mr.', 'mrs.', 'ms.', 'prof.', 'inc.', 'ltd.', 'corp.', 'fig.',
  'eq.', 'sec.', 'vol.', 'no.', 'vs.', 'etc.', 'e.g.', 'i.e.', 'u.s.', 'al.'
]);

/**
 * Step 1: Non-destructive text cleaning for readable storage and embeddings.
 * Removes extraction artifacts (null bytes, soft hyphens, broken line wraps)
 * while preserving original casing, punctuation, and numeric values.
 */
export function cleanExtractedText(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/\u0000/g, '')
    .replace(/\u00AD/g, '')
    // Join words broken across lines with hyphenation (e.g., "multi-\ndocument")
    .replace(/([a-zA-Z])-\r?\n([a-zA-Z])/g, '$1$2')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Step 2: Sentence Segmentation
 * Uses Intl.Segmenter when available, falling back to abbreviation-aware regex splitting.
 */
export function segmentSentences(text: string): string[] {
  const cleaned = cleanExtractedText(text);
  if (!cleaned) return [];

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
    const sentences: string[] = [];
    for (const seg of segmenter.segment(cleaned)) {
      const s = seg.segment.trim();
      if (s.length > 0) sentences.push(s);
    }
    return sentences;
  }

  const rawParts = cleaned.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  const merged: string[] = [];
  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const prev = merged[merged.length - 1];
    if (prev) {
      const lastWord = prev.split(/\s+/).pop()?.toLowerCase() ?? '';
      if (ABBREVIATIONS.has(lastWord)) {
        merged[merged.length - 1] = `${prev} ${trimmed}`;
        continue;
      }
    }
    merged.push(trimmed);
  }
  return merged;
}

/**
 * Step 3: Word Tokenization & Normalization
 * Lowercases text, strips special symbols, and extracts alphanumeric tokens.
 */
export function tokenizeText(text: string): string[] {
  const normalized = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return [];
  return normalized
    .split(' ')
    .map((tok) => tok.replace(/^-+|-+$/g, ''))
    .filter((tok) => tok.length >= 2 && !/^\d+$/.test(tok));
}

/**
 * Step 4 & 5: Morphological Lemmatization + Stop-word Removal
 * Reduces inflected forms to canonical dictionary lemmas.
 */
export function lemmatizeToken(token: string): string {
  const t = token.toLowerCase();
  if (IRREGULAR_LEMMAS[t]) {
    return IRREGULAR_LEMMAS[t];
  }
  if (t.length <= 3) return t;

  if (t.endsWith('ies') && t.length > 4) {
    return `${t.slice(0, -3)}y`;
  }
  if (t.endsWith('ied') && t.length > 4) {
    return `${t.slice(0, -3)}y`;
  }
  if (t.endsWith('sses') || t.endsWith('xes') || t.endsWith('ches') || t.endsWith('shes')) {
    return t.slice(0, -2);
  }
  if (t.endsWith('ing') && t.length > 5) {
    const stem = t.slice(0, -3);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      return stem.slice(0, -1);
    }
    return stem;
  }
  if (t.endsWith('ed') && t.length > 4) {
    const stem = t.slice(0, -2);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      return stem.slice(0, -1);
    }
    return stem;
  }
  if (t.endsWith('ational') && t.length > 8) {
    return `${t.slice(0, -5)}e`;
  }
  if (t.endsWith('ization') && t.length > 8) {
    return `${t.slice(0, -5)}e`;
  }
  if (t.endsWith('ments') && t.length > 6) {
    return t.slice(0, -1);
  }
  if (t.endsWith('ness') && t.length > 6) {
    return t.slice(0, -4);
  }
  if (t.endsWith('ment') && t.length > 6) {
    return t.slice(0, -4);
  }
  if (t.endsWith('ly') && t.length > 4) {
    return t.slice(0, -2);
  }
  if (t.endsWith('s') && !t.endsWith('ss') && !t.endsWith('us') && !t.endsWith('is') && t.length > 3) {
    return t.slice(0, -1);
  }
  return t;
}

export function preprocessForNlp(
  text: string,
  removeStopWords = true
): { tokens: string[]; lemmas: string[] } {
  const rawTokens = tokenizeText(text);
  const filteredTokens = removeStopWords
    ? rawTokens.filter((t) => !STOP_WORDS.has(t))
    : rawTokens;
  const lemmas = filteredTokens
    .map(lemmatizeToken)
    .filter((l) => l.length >= 2 && (!removeStopWords || !STOP_WORDS.has(l)));

  return { tokens: filteredTokens, lemmas };
}

/**
 * Step 6: Term Frequency (TF) Vector Construction
 * Normalized sublinear TF: 1 + log(count) divided by total terms or L2 norm.
 */
export function buildTermFrequencyVector(lemmas: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const lemma of lemmas) {
    counts[lemma] = (counts[lemma] ?? 0) + 1;
  }
  const total = lemmas.length || 1;
  const tf: Record<string, number> = {};
  for (const [term, count] of Object.entries(counts)) {
    tf[term] = count / total;
  }
  return tf;
}

/**
 * Document-level NLP Statistics & Salient Keyword Extraction
 */
export function analyzeDocumentNlp(fullText: string): NlpAnalysisSummary {
  const sentences = segmentSentences(fullText);
  const rawTokens = tokenizeText(fullText);
  const { tokens, lemmas } = preprocessForNlp(fullText, true);

  const uniqueLemmas = new Set(lemmas);
  const counts: Record<string, number> = {};
  for (const l of lemmas) {
    counts[l] = (counts[l] ?? 0) + 1;
  }

  // Approximate intra-document TF-IDF by comparing sentence-level DF vs document TF
  const sentenceDf: Record<string, number> = {};
  for (const sentence of sentences) {
    const sLemmas = new Set(preprocessForNlp(sentence, true).lemmas);
    for (const l of sLemmas) {
      sentenceDf[l] = (sentenceDf[l] ?? 0) + 1;
    }
  }

  const totalSentences = Math.max(sentences.length, 1);
  const totalLemmas = Math.max(lemmas.length, 1);

  const topKeywords: NlpKeyword[] = Object.entries(counts)
    .map(([term, count]) => {
      const tf = count / totalLemmas;
      const df = sentenceDf[term] ?? 1;
      const idf = Math.log((totalSentences + 1) / (df + 0.5)) + 1;
      return {
        term,
        count,
        tfidf: Number((tf * idf * 100).toFixed(3)),
      };
    })
    .sort((a, b) => b.tfidf - a.tfidf)
    .slice(0, 14);

  return {
    sentenceCount: sentences.length,
    tokenCount: rawTokens.length,
    uniqueLemmaCount: uniqueLemmas.size,
    lexicalDiversity:
      tokens.length > 0 ? Number((uniqueLemmas.size / tokens.length).toFixed(3)) : 0,
    avgSentenceLength:
      sentences.length > 0 ? Number((rawTokens.length / sentences.length).toFixed(1)) : 0,
    topKeywords,
    sampleTokens: tokens.slice(0, 12),
    sampleLemmas: lemmas.slice(0, 12),
  };
}
