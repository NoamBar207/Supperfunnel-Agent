import { HumanMessage } from "@langchain/core/messages";
import { Command, INTERRUPT, isGraphInterrupt, isInterrupted } from "@langchain/langgraph";
import type { Response } from "express";
import { Router } from "express";
import type { HitlResumePayload } from "@superfunnel/shared";
import type { SuperFunnelCompiledGraph } from "../graph/buildGraph.js";
import { pickPublicState } from "../graph/publicState.js";
import type { SuperFunnelState } from "../graph/state.js";

function respondCompleted(res: Response, out: SuperFunnelState) {
  res.json({
    ok: true,
    phase: "completed" as const,
    state: pickPublicState(out),
  });
}

function respondInterrupted(
  res: Response,
  interrupts: unknown,
  out?: SuperFunnelState,
) {
  res.json({
    ok: true,
    phase: "interrupted" as const,
    interrupts,
    ...(out ? { state: pickPublicState(out) } : {}),
  });
}

export function createAgentRouter(graph: SuperFunnelCompiledGraph) {
  const r = Router();

  /**
   * Run or resume the graph.
   * - Without `resume`: supply `message` (+ optional `companyId`).
   * - With `resume`: HITL decision after `interrupt` (Phase D).
   */
  r.post("/agent/message", async (req, res, next) => {
    try {
      const body = req.body as {
        threadId?: string;
        message?: string;
        companyId?: string;
        resume?: HitlResumePayload;
      };

      if (!body.threadId || typeof body.threadId !== "string") {
        res.status(400).json({ ok: false, error: "threadId (string) is required" });
        return;
      }

      const config = { configurable: { thread_id: body.threadId } };

      if (body.resume != null) {
        if (body.resume.decision !== "approve" && body.resume.decision !== "reject") {
          res.status(400).json({ ok: false, error: "resume.decision must be approve | reject" });
          return;
        }

        const outUnknown = await graph.invoke(new Command({ resume: body.resume }), config);
        const out = outUnknown as SuperFunnelState;

        if (isInterrupted(outUnknown)) {
          respondInterrupted(res, outUnknown[INTERRUPT], out);
          return;
        }

        respondCompleted(res, out);
        return;
      }

      if (!body.message || typeof body.message !== "string") {
        res.status(400).json({ ok: false, error: "message required when resume is omitted" });
        return;
      }

      const input = {
        messages: [new HumanMessage(body.message)],
        ...(body.companyId ? { companyId: body.companyId } : {}),
      };

      try {
        const outUnknown = await graph.invoke(input, config);
        const out = outUnknown as SuperFunnelState;

        if (isInterrupted(outUnknown)) {
          respondInterrupted(res, outUnknown[INTERRUPT], out);
          return;
        }

        respondCompleted(res, out);
      } catch (e) {
        if (isGraphInterrupt(e)) {
          respondInterrupted(res, e.interrupts);
          return;
        }
        throw e;
      }
    } catch (e) {
      next(e);
    }
  });

  return r;
}
