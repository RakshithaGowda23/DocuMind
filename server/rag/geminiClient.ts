import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;

export const PRIMARY_TEXT_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_LITE_MODEL = 'gemini-3.1-flash-lite';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function formatGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);

  if (/PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(raw)) {
    return new Error(
      'Gemini API authentication failed. Please verify your API key in Settings > Secrets.'
    );
  }

  if (/429|RESOURCE_EXHAUSTED|Quota exceeded/i.test(raw)) {
    const retryMatch = raw.match(/Please retry in ([^\s."\\]+)/i);
    const retryHint = retryMatch ? ` Retry window: ${retryMatch[1]}.` : '';
    return new Error(
      `Gemini API quota exceeded (429 RESOURCE_EXHAUSTED).${retryHint} Your current key reached its Free Tier request limit. Upgrade to a billing-enabled API key in Settings > Secrets to increase your quota.`
    );
  }

  return err instanceof Error ? err : new Error(raw);
}

function isDailyQuotaExhausted(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /GenerateRequestsPerDay|PerDay|FreeTier/i.test(msg) && /429|RESOURCE_EXHAUSTED/i.test(msg);
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 2,
  baseDelayMs = 600
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      // Never retry daily quota exhaustion — it will fail identically and waste latency
      if (isDailyQuotaExhausted(err)) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        /429|500|503|RESOURCE_EXHAUSTED|UNAVAILABLE|timeout|ECONNRESET/i.test(msg);
      if (!isTransient || attempt === retries) {
        throw err;
      }
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

/**
 * Executes a Gemini generateContent call with retry on transient errors.
 * If the primary model exhausts its Free Tier daily request quota (20 RPD),
 * attempts one call on `gemini-3.1-flash-lite` before surfacing a formatted
 * quota message directing the user to Settings > Secrets.
 */
export async function generateWithQuotaFallback(
  params: Omit<GenerateContentParameters, 'model'> & { model?: string }
): Promise<GenerateContentResponse> {
  const ai = getGeminiClient();
  const primaryModel = params.model ?? PRIMARY_TEXT_MODEL;

  try {
    return await withRetry(() =>
      ai.models.generateContent({
        ...params,
        model: primaryModel,
      })
    );
  } catch (err: unknown) {
    if (isDailyQuotaExhausted(err) && primaryModel !== FALLBACK_LITE_MODEL) {
      try {
        return await ai.models.generateContent({
          ...params,
          model: FALLBACK_LITE_MODEL,
        });
      } catch (fallbackErr: unknown) {
        throw formatGeminiError(fallbackErr);
      }
    }
    throw formatGeminiError(err);
  }
}
