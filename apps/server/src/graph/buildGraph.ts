import { END, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import {
  applyCommit,
  buildProfile,
  draftEmail,
  hitlReview,
  researchCollect,
  respondChat,
  reviseAfterReject,
  routerIntent,
} from "./nodes.js";
import { SuperFunnelAnnotation } from "./state.js";

type GState = typeof SuperFunnelAnnotation.State;

function routeAfterRouter(s: GState): "research_collect" | "respond_chat" {
  return s.routing?.nextStep ?? "respond_chat";
}

function routeAfterHitl(s: GState): "apply_commit" | "revise_after_reject" {
  return s.hitl?.lastDecision === "approve" ? "apply_commit" : "revise_after_reject";
}

function routeAfterReject(s: GState): "build_profile" | "draft_email" {
  return s.routing?.rejectTarget === "revise_profile" ? "build_profile" : "draft_email";
}

/**
 * SuperFunnel LangGraph: nodes & edges match `.cursor/project_context.md`.
 * Checkpointing via `MemorySaver` for local interrupt/resume.
 */
export function buildSuperFunnelGraph() {
  const graph = new StateGraph(SuperFunnelAnnotation)
    .addNode("router_intent", routerIntent)
    .addNode("research_collect", researchCollect)
    .addNode("build_profile", buildProfile)
    .addNode("draft_email", draftEmail)
    .addNode("hitl_review", hitlReview)
    .addNode("apply_commit", applyCommit)
    .addNode("revise_after_reject", reviseAfterReject)
    .addNode("respond_chat", respondChat)
    .addEdge(START, "router_intent")
    .addConditionalEdges("router_intent", routeAfterRouter, {
      research_collect: "research_collect",
      respond_chat: "respond_chat",
    })
    .addEdge("research_collect", "build_profile")
    .addEdge("build_profile", "draft_email")
    .addEdge("draft_email", "hitl_review")
    .addConditionalEdges("hitl_review", routeAfterHitl, {
      apply_commit: "apply_commit",
      revise_after_reject: "revise_after_reject",
    })
    .addEdge("apply_commit", END)
    .addEdge("respond_chat", END)
    .addConditionalEdges("revise_after_reject", routeAfterReject, {
      build_profile: "build_profile",
      draft_email: "draft_email",
    });

  return graph.compile({ checkpointer: new MemorySaver() });
}

export type SuperFunnelCompiledGraph = ReturnType<typeof buildSuperFunnelGraph>;
