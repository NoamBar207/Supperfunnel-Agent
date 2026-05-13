import { z } from "zod";

/** Zod mirrors of `@superfunnel/shared` shapes for `withStructuredOutput`. */

export const keyPersonSchema = z.object({
  name: z.string(),
  title: z.string().optional(),
  linkedinUrl: z.string().optional(),
  notes: z.string().optional(),
});

export const newsItemSchema = z.object({
  headline: z.string(),
  summary: z.string().optional(),
  url: z.string().optional(),
  date: z.string().optional(),
});

export const sourceSchema = z.object({
  title: z.string().optional(),
  url: z.string(),
});

export const companyProfileSchema = z.object({
  summary: z.string().describe("2–4 sentence neutral overview of what the company does and ICP"),
  technologies: z.array(z.string()).describe("Stack, infra, or notable tech / product surface"),
  keyPeople: z.array(keyPersonSchema).describe("Named leaders only if cited in sources"),
  recentNews: z.array(newsItemSchema).describe("Recent news; use urls from search when possible"),
  risksOrUnknowns: z.array(z.string()).optional().describe("Gaps, unverified claims, or caveats"),
  sources: z.array(sourceSchema).optional().describe("URLs supporting the profile"),
});

export const emailDraftSchema = z.object({
  subject: z.string().describe("Short, specific B2B email subject"),
  body: z.string().describe("Plain-text email body; no HTML; 120–200 words max unless richer context demands"),
  suggestedTrigger: z.string().describe("One line: best moment to send (e.g. after funding, launch, hire)"),
  triggerRationale: z.string().optional().describe("One sentence tying trigger to profile/news"),
});

export type ZodCompanyProfile = z.infer<typeof companyProfileSchema>;
export type ZodEmailDraft = z.infer<typeof emailDraftSchema>;
