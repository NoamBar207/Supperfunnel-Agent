import type { SuperFunnelState } from "./state.js";

/** Safe subset of graph state for HTTP/SSE clients (no raw message history). */
export function pickPublicState(state: SuperFunnelState) {
  const messages = state.messages;
  const last = Array.isArray(messages) ? messages.at(-1) : undefined;
  const rawContent = last?.content;
  const lastMessage =
    typeof rawContent === "string"
      ? rawContent
      : rawContent !== undefined
        ? JSON.stringify(rawContent)
        : undefined;

  return {
    companyId: state.companyId,
    companyKey: state.companyKey,
    researchNotesPreview: (state.researchNotes ?? "").slice(0, 500),
    profile: state.profile ?? null,
    profilePending: state.profilePending ?? null,
    emailDraft: state.emailDraft ?? null,
    hitl: state.hitl ?? null,
    routing: state.routing ?? null,
    errors: state.errors ?? [],
    lastMessage,
  };
}
