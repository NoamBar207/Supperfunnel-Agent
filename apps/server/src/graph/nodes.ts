import { AIMessage, HumanMessage, ToolMessage, type BaseMessage } from "@langchain/core/messages";
import { interrupt } from "@langchain/langgraph";
import type { CompanyProfile, EmailDraft, HitlResumePayload, PendingApprovalPayload } from "@superfunnel/shared";
import { getFirestoreOrNull, persistApprovedCompany } from "../firebaseAdmin.js";
import { draftOutreachEmail, extractCompanyProfile } from "./llm/gemini.js";
import type { SuperFunnelState } from "./state.js";
import type { RouterNextStep, RoutingState } from "./types.js";
import { getTavilySearchTool } from "./tools/tavilySearch.js";

function lastHumanText(messages: BaseMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m instanceof HumanMessage) {
      const c = m.content;
      return typeof c === "string" ? c : JSON.stringify(c);
    }
  }
  return "";
}

function slugCompanyKey(raw: string): string {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "company";
}

/** Heuristic: full outbound flow when user asks to research / profile a company. */
function isResearchIntent(text: string): boolean {
  const t = text.toLowerCase();
  if (t.includes("research") || t.includes("look up") || t.includes("profile")) return true;
  if (/\b[\w.-]+\.(com|io|co|ai|net|org)\b/.test(t)) return true;
  return false;
}

function extractCompanyKey(text: string): string | undefined {
  const domainMatch = text.match(/\b([\w.-]+\.(?:com|io|co|ai|net|org))\b/i);
  if (domainMatch) return domainMatch[1].toLowerCase();
  const quoted = text.match(/"([^"]+)"/);
  if (quoted) return quoted[1].trim();
  const cleaned = text
    .replace(/^(please\s+)?(start\s+)?research(ing)?\s+/i, "")
    .replace(/^research\s+/i, "")
    .trim();
  if (cleaned.length > 1) return cleaned.split(/[.!?]/)[0]?.trim();
  return undefined;
}

export async function routerIntent(state: SuperFunnelState) {
  const text = lastHumanText(state.messages);
  const nextStep: RouterNextStep = isResearchIntent(text) ? "research_collect" : "respond_chat";
  const companyKey = extractCompanyKey(text) ?? state.companyKey;
  const routing: RoutingState = { nextStep };
  const companyId = state.companyId ?? (companyKey ? slugCompanyKey(companyKey) : undefined);

  return {
    routing,
    companyKey,
    companyId,
  };
}

function formatTavilyResult(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "string") return raw;
  try {
    return JSON.stringify(raw, null, 2);
  } catch {
    return String(raw);
  }
}

export async function researchCollect(state: SuperFunnelState) {
  const query = (state.companyKey ?? lastHumanText(state.messages)) || "unknown company";
  const tool = getTavilySearchTool();
  const raw = await tool.invoke({ query });
  const toolContent = formatTavilyResult(raw);
  const toolCallId = `tavily-${Date.now()}`;
  const deltaNotes = `--- tavily_search(${query}) ---\n${toolContent}`;

  return {
    researchNotes: deltaNotes,
    messages: [
      new AIMessage({
        content: "",
        tool_calls: [{ id: toolCallId, name: "tavily_search", args: { query } }],
      }),
      new ToolMessage({
        content: toolContent,
        tool_call_id: toolCallId,
        name: "tavily_search",
      }),
    ],
  };
}

function profileFallback(key: string, err: string): CompanyProfile {
  return {
    summary: `Automatic profile extraction failed for “${key}”. Use research notes or retry.`,
    technologies: [],
    keyPeople: [],
    recentNews: [],
    risksOrUnknowns: [err],
  };
}

/** Gemini: structured CompanyProfile from Tavily research notes. */
export async function buildProfile(state: SuperFunnelState) {
  const key = state.companyKey ?? "this company";
  const notes = state.researchNotes ?? "";
  const userFeedback =
    state.hitl?.lastDecision === "reject" ? state.hitl.userFeedback : undefined;

  try {
    const profilePending = await extractCompanyProfile({
      companyKey: key,
      researchNotes: notes,
      userFeedback,
    });
    return {
      profilePending,
      messages: [new AIMessage(`Built a structured profile for “${key}” using Gemini + your research notes.`)],
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      profilePending: profileFallback(key, msg),
      errors: [`build_profile: ${msg}`],
      messages: [new AIMessage(`Profile extraction failed (${msg}). A minimal fallback profile was stored; you can reject at review and ask for a fix.`)],
    };
  }
}

function emailFallback(key: string, err: string): EmailDraft {
  return {
    subject: `${key}: quick intro (draft failed — see body)`,
    body: `Hi,\n\nWe couldn’t finish the automated draft (${err}). Please regenerate after fixing keys or profile data.\n`,
    suggestedTrigger: "After profile and email generation succeed",
    triggerRationale: "Fallback path after LLM error",
  };
}

/** Gemini: B2B cold email from structured profile. */
export async function draftEmail(state: SuperFunnelState) {
  const basis = state.profilePending ?? state.profile;
  const key = state.companyKey ?? "your team";
  const userFeedback =
    state.hitl?.lastDecision === "reject" ? state.hitl.userFeedback : undefined;

  if (!basis) {
    return {
      errors: ["draft_email: no profile to use"],
      emailDraft: emailFallback(key, "missing profile"),
      messages: [new AIMessage("Cannot draft email without a profile.")],
    };
  }

  try {
    const emailDraft = await draftOutreachEmail({
      companyKey: key,
      profileJson: JSON.stringify(basis, null, 2),
      userFeedback,
    });
    return {
      emailDraft,
      messages: [new AIMessage("Drafted a B2B outreach email with Gemini from the profile.")],
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      emailDraft: emailFallback(key, msg),
      errors: [`draft_email: ${msg}`],
      messages: [new AIMessage(`Email draft failed (${msg}). A stub email was stored so the review step can still run.`)],
    };
  }
}

export async function hitlReview(state: SuperFunnelState) {
  const proposalVersion = (state.hitl?.proposalVersion ?? 0) + 1;
  const profile = state.profilePending;
  const emailDraft = state.emailDraft;

  if (!profile || !emailDraft) {
    return {
      errors: ["hitl_review: missing profilePending or emailDraft"],
      messages: [new AIMessage("Cannot run review: incomplete state.")],
    };
  }

  const interruptPayload: PendingApprovalPayload & { companyId?: string } = {
    proposalVersion,
    profile,
    emailDraft,
    companyId: state.companyId,
  };

  const resume = interrupt(interruptPayload) as HitlResumePayload;

  if (resume.decision === "approve") {
    return {
      hitl: {
        phase: "idle" as const,
        proposalVersion,
        lastDecision: "approve" as const,
      },
    };
  }

  return {
    hitl: {
      phase: "idle" as const,
      proposalVersion,
      lastDecision: "reject" as const,
      userFeedback: resume.feedback ?? "",
    },
  };
}

/** Persists approved profile + email to `companies/{companyId}` when Firebase Admin is configured. */
export async function applyCommit(state: SuperFunnelState) {
  const committed = state.profilePending ?? state.profile;
  const emailDraft = state.emailDraft;
  if (!committed || !emailDraft) {
    return {
      errors: ["apply_commit: missing data"],
      messages: [new AIMessage("Nothing to commit.")],
    };
  }

  const companyKey = state.companyKey ?? state.companyId ?? "company";
  const companyId = state.companyId ?? slugCompanyKey(companyKey);
  const displayName = state.companyKey ?? companyId;
  const domain =
    companyKey.includes(".") && !/\s/.test(companyKey) ? companyKey.toLowerCase() : undefined;

  const db = getFirestoreOrNull();
  if (!db) {
    console.warn(
      "[apply_commit] GOOGLE_APPLICATION_CREDENTIALS not set — skipping Firestore (set path to service account JSON).",
    );
    return {
      profile: committed,
      messages: [
        new AIMessage(
          `Approved. Firestore is not configured on the server (set GOOGLE_APPLICATION_CREDENTIALS to your service-account JSON path). Nothing was persisted.`,
        ),
      ],
    };
  }

  const saved = await persistApprovedCompany(db, {
    companyId,
    displayName,
    domain,
    profile: committed,
    emailDraft,
  });

  if (!saved.ok) {
    return {
      profile: committed,
      errors: [`apply_commit: ${saved.message}`],
      messages: [
        new AIMessage(
          `Approve recorded in-session, but saving to Firestore failed: ${saved.message}`,
        ),
      ],
    };
  }

  return {
    profile: committed,
    messages: [
      new AIMessage(`Approved and saved to Firestore at companies/${companyId}.`),
    ],
  };
}

export async function reviseAfterReject(state: SuperFunnelState) {
  const feedback = (state.hitl?.userFeedback ?? "").toLowerCase();
  const rejectTarget: RoutingState["rejectTarget"] =
    /profile|people|news|tech|research/.test(feedback) ? "revise_profile" : "revise_email";

  return {
    routing: { rejectTarget },
    messages: [
      new AIMessage(
        `Got it — revising (${rejectTarget}) with your feedback.`,
      ),
    ],
  };
}

export async function respondChat(state: SuperFunnelState) {
  void state;
  return {
    messages: [
      new AIMessage(
        "Mock chat-only path. Ask me to **research** a company (e.g. “Start researching monday.com”) to run Tavily search, Gemini profile + email, and the human review gate.",
      ),
    ],
  };
}
