/**
 * Server secrets and model configuration (read after `dotenv/config` in entrypoint).
 */
export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

export function getGoogleApiKey(): string {
  return requireEnv("GOOGLE_API_KEY");
}

export function getTavilyApiKey(): string {
  return requireEnv("TAVILY_API_KEY");
}

/** Gemini model id (e.g. `gemini-2.0-flash`, `gemini-1.5-flash`). */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
}
