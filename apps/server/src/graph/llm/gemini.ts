import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { getGeminiModel, getGoogleApiKey } from "../../config/env.js";
import { companyProfileSchema, emailDraftSchema } from "../schemas/extraction.js";

let chatSingleton: ChatGoogleGenerativeAI | null = null;

function geminiRetryAttempts(): number {
  const raw = process.env.GEMINI_RETRY_ATTEMPTS?.trim();
  const n = raw ? Number(raw) : 4;
  if (!Number.isFinite(n) || n < 1) return 4;
  return Math.min(Math.floor(n), 12);
}

function isRateLimitError(message: string): boolean {
  return /\b429\b|Too Many Requests|RESOURCE_EXHAUSTED/i.test(message);
}

/** Free-tier **daily** caps won't heal after a short backoff — fail fast with the API message. */
function isDailyQuotaExhausted(message: string): boolean {
  return /PerDayPerProjectPerModel-FreeTier|GenerateRequestsPerDay|generate_content_free_tier_requests/i.test(
    message,
  );
}

function parseRetryAfterSeconds(message: string): number | undefined {
  const m = message.match(/retry in ([\d.]+)\s*s/i);
  if (!m) return undefined;
  const sec = Number.parseFloat(m[1]);
  if (!Number.isFinite(sec)) return undefined;
  return Math.min(Math.ceil(sec) + 1, 120);
}

/** Honors Gemini `retry in …s` when present; exponential backoff otherwise. Skips retries on daily quota. */
async function withGeminiBackoff<T>(run: () => Promise<T>): Promise<T> {
  const maxAttempts = geminiRetryAttempts();
  let last: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await run();
    } catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      if (!isRateLimitError(msg)) throw e;
      if (isDailyQuotaExhausted(msg)) throw e;
      if (attempt >= maxAttempts) throw e;
      const waitSec = parseRetryAfterSeconds(msg) ?? Math.min(2 ** attempt, 45);
      await new Promise((r) => setTimeout(r, waitSec * 1000));
    }
  }
  throw last;
}

export function getGeminiChat(): ChatGoogleGenerativeAI {
  if (!chatSingleton) {
    chatSingleton = new ChatGoogleGenerativeAI({
      model: getGeminiModel(),
      temperature: 0.25,
      maxOutputTokens: 8192,
      apiKey: getGoogleApiKey(),
      /** Backoff is handled in `withGeminiBackoff` so 429s don't hammer the API. */
      maxRetries: 0,
    });
  }
  return chatSingleton;
}

const profileSystem = `You are a B2B research assistant. Extract a structured company profile from the research text only.
Rules:
- Do not invent facts. If something is unknown, put it in risksOrUnknowns.
- Prefer information that clearly refers to the target company (disambiguate same names).
- technologies: product/engineering surface (languages, frameworks, cloud) only if evidenced.
- keyPeople: only real names explicitly present in the research.
- recentNews: tie headlines to URLs from the research when available.
- sources: include the most relevant URLs from the research (title optional).`;

const emailSystem = `You are a thoughtful B2B SaaS marketer. Draft one outbound cold email (plain text).
Rules:
- Tone: professional, concise, not hypey; one clear value hypothesis tied to facts in the profile.
- Reference 1–2 specific, verifiable signals from the profile (tech, news, role) — no fabrication.
- suggestedTrigger must be actionable timing (e.g. "48h after Series B announcement", "post‑conf follow‑up").
- Do not include markdown bullets in the body; short paragraphs only.`;

export async function extractCompanyProfile(params: {
  companyKey: string;
  researchNotes: string;
  userFeedback?: string;
}) {
  const model = getGeminiChat().withStructuredOutput(companyProfileSchema, { name: "company_profile" });
  const feedbackBlock = params.userFeedback?.trim()
    ? `\n\nUser revision notes (prior reject):\n${params.userFeedback.trim()}`
    : "";
  const text = await withGeminiBackoff(() =>
    model.invoke([
      new SystemMessage(profileSystem),
      new HumanMessage(
        `Target company label (for disambiguation): ${params.companyKey}\n\nResearch notes (from web search):\n${params.researchNotes}${feedbackBlock}`,
      ),
    ]),
  );
  return text;
}

export async function draftOutreachEmail(params: {
  companyKey: string;
  profileJson: string;
  userFeedback?: string;
}) {
  const model = getGeminiChat().withStructuredOutput(emailDraftSchema, { name: "email_draft" });
  const feedbackBlock = params.userFeedback?.trim()
    ? `\n\nUser revision notes (prior reject):\n${params.userFeedback.trim()}`
    : "";
  const text = await withGeminiBackoff(() =>
    model.invoke([
      new SystemMessage(emailSystem),
      new HumanMessage(
        `Company focus: ${params.companyKey}\n\nStructured profile (JSON):\n${params.profileJson}${feedbackBlock}`,
      ),
    ]),
  );
  return text;
}
