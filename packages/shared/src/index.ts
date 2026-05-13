/**
 * Firestore: `companies/{companyId}`
 * Align field names with security rules and Admin SDK writes (later phases).
 */
export type AgentStatus =
  | "idle"
  | "researching"
  | "drafting"
  | "awaiting_approval"
  | "saving"
  | "error";

export interface KeyPerson {
  name: string;
  title?: string;
  linkedinUrl?: string;
  notes?: string;
}

export interface NewsItem {
  headline: string;
  summary?: string;
  url?: string;
  date?: string;
}

/** Structured company profile (committed after HITL in later phases). */
export interface CompanyProfile {
  summary: string;
  technologies: string[];
  keyPeople: KeyPerson[];
  recentNews: NewsItem[];
  risksOrUnknowns?: string[];
  sources?: { title?: string; url: string }[];
}

export interface EmailDraft {
  subject: string;
  body: string;
  suggestedTrigger: string;
  triggerRationale?: string;
}

/** Human-in-the-loop: client sends this to resume after `interrupt` (backend / future UI). */
export interface HitlResumePayload {
  decision: "approve" | "reject";
  feedback?: string;
}

/** Human-in-the-loop payload surfaced to the UI when the graph interrupts. */
export interface PendingApprovalPayload {
  proposalVersion: number;
  profile: CompanyProfile;
  emailDraft: EmailDraft;
}

export interface CompanyDocument {
  name: string;
  domain?: string;
  status: AgentStatus;
  profile: CompanyProfile | null;
  emailDraft: EmailDraft | null;
  pendingApproval?: PendingApprovalPayload | null;
  agentThreadId?: string;
  lastError?: string;
  createdAtMs: number;
  updatedAtMs: number;
}
