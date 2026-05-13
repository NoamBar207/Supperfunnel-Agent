import type { CompanyProfile, EmailDraft } from "@superfunnel/shared";
import { Annotation, MessagesAnnotation } from "@langchain/langgraph";
import type { HitlState, RoutingState } from "./types.js";

/**
 * LangGraph state aligned with `.cursor/project_context.md` architecture.
 */
export const SuperFunnelAnnotation = Annotation.Root({
  ...MessagesAnnotation.spec,
  companyId: Annotation<string | undefined>(),
  companyKey: Annotation<string | undefined>(),
  researchNotes: Annotation<string>({
    reducer: (left, right) => {
      if (right === undefined || right === "") return left;
      return left ? `${left}\n\n${right}` : right;
    },
    default: () => "",
  }),
  profile: Annotation<CompanyProfile | null>(),
  profilePending: Annotation<CompanyProfile | null>(),
  emailDraft: Annotation<EmailDraft | null>(),
  hitl: Annotation<HitlState | undefined>(),
  routing: Annotation<RoutingState | undefined>(),
  errors: Annotation<string[]>({
    reducer: (left, right) => {
      if (!right?.length) return left;
      return left.concat(right);
    },
    default: () => [],
  }),
});

export type SuperFunnelState = typeof SuperFunnelAnnotation.State;
