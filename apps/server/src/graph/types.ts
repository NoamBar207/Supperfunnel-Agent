export type HitlPhase = "idle" | "awaiting_approval";

export type RouterNextStep = "research_collect" | "respond_chat";

export type HitlState = {
  phase: HitlPhase;
  proposalVersion: number;
  lastDecision?: "approve" | "reject";
  userFeedback?: string;
};

export type RoutingState = {
  nextStep?: RouterNextStep;
  rejectTarget?: "revise_profile" | "revise_email";
};
