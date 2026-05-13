import { BaseMessage, HumanMessage } from "@langchain/core/messages";
import { Command, GraphRunStream, isGraphInterrupt } from "@langchain/langgraph";
import type { Response } from "express";
import { Router } from "express";
import type { HitlResumePayload } from "@superfunnel/shared";
import type { SuperFunnelCompiledGraph } from "../graph/buildGraph.js";
import { pickPublicState } from "../graph/publicState.js";
import type { SuperFunnelState } from "../graph/state.js";

function initSse(res: Response) {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
}

/** Avoid torn chunked responses if the handler throws after headers are flushed. */
function safeEndSse(res: Response) {
  if (res.writableEnded) return;
  try {
    res.end();
  } catch {
    /* socket already closed */
  }
}

function stringifySsePayload(data: unknown): string {
  try {
    return JSON.stringify(data, jsonReplacer);
  } catch {
    return JSON.stringify({
      error: "non_serializable_payload",
      hint: "LangGraph event contained circular or non-JSON data; omitting raw payload.",
    });
  }
}

/** SSE line folding: multiline JSON becomes multiple `data:` lines per spec. */
function sendSse(res: Response, event: string, data: unknown) {
  const json = stringifySsePayload(data);
  const folded = json.replace(/\r?\n/g, "\ndata: ");
  try {
    res.write(`event: ${event}\ndata: ${folded}\n\n`);
  } catch {
    /* Client disconnected (ECONNRESET) — avoid crashing the request handler. */
  }
}

function jsonReplacer(_key: string, value: unknown): unknown {
  if (value instanceof BaseMessage) {
    const msg = value as BaseMessage & { _getType?: () => string };
    return {
      lc_message_type: typeof msg._getType === "function" ? msg._getType() : msg.constructor?.name,
      content: msg.content,
    };
  }
  if (typeof value === "bigint") return value.toString();
  return value;
}

async function pumpTokensToSse(res: Response, run: GraphRunStream<SuperFunnelState>) {
  try {
    for await (const handle of run.messages) {
      const node = handle.node;
      try {
        for await (const chunk of handle.text) {
          sendSse(res, "token", { node, chunk });
        }
      } catch {
        /* ignore single-handle failures */
      }
    }
  } catch {
    /* ignore — stream may close early */
  }
}

async function streamGraphSSE(params: {
  res: Response;
  graph: SuperFunnelCompiledGraph;
  threadId: string;
  /** Graph input or `Command` for HITL resume. */
  input: Parameters<SuperFunnelCompiledGraph["streamEvents"]>[0];
}) {
  const { res, graph, threadId, input } = params;
  initSse(res);

  try {
    let run: GraphRunStream<SuperFunnelState>;
    try {
      run = (await graph.streamEvents(input, {
        version: "v3",
        configurable: { thread_id: threadId },
      })) as GraphRunStream<SuperFunnelState>;
    } catch (e) {
      if (isGraphInterrupt(e)) {
        sendSse(res, "interrupt", {
          threadId,
          interrupts: e.interrupts,
        });
        sendSse(res, "completed", { threadId, phase: "interrupted" });
        return;
      }
      sendSse(res, "error", { message: e instanceof Error ? e.message : String(e) });
      return;
    }

    const tokenPump = pumpTokensToSse(res, run);

    try {
      for await (const ev of run) {
        sendSse(res, "graph", {
          seq: ev.seq,
          method: ev.method,
          node: ev.params.node,
          namespace: ev.params.namespace,
          timestamp: ev.params.timestamp,
          data: ev.params.data,
        });
      }
    } catch (e) {
      if (isGraphInterrupt(e)) {
        sendSse(res, "interrupt", {
          threadId,
          interrupts: e.interrupts,
        });
        sendSse(res, "completed", { threadId, phase: "interrupted" });
        await tokenPump.catch(() => undefined);
        return;
      }
      sendSse(res, "error", { message: e instanceof Error ? e.message : String(e) });
      await tokenPump.catch(() => undefined);
      return;
    }

    await tokenPump.catch(() => undefined);

    let final: SuperFunnelState | undefined;
    try {
      final = (await run.output) as SuperFunnelState;
    } catch {
      final = undefined;
    }

    if (run.interrupted) {
      sendSse(res, "interrupt", {
        threadId,
        interrupts: run.interrupts.map((i) => ({
          interruptId: i.interruptId,
          /** Proposed profile + email from `hitl_review` (`interrupt()` payload). */
          payload: i.payload,
        })),
        state: final ? pickPublicState(final) : undefined,
      });
      sendSse(res, "completed", {
        threadId,
        phase: "interrupted" as const,
        state: final ? pickPublicState(final) : undefined,
      });
    } else {
      sendSse(res, "completed", {
        threadId,
        phase: "completed" as const,
        state: final ? pickPublicState(final) : undefined,
      });
    }
  } catch (unexpected) {
    sendSse(res, "error", {
      message: unexpected instanceof Error ? unexpected.message : String(unexpected),
    });
  } finally {
    safeEndSse(res);
  }
}

export function createChatRouter(graph: SuperFunnelCompiledGraph) {
  const r = Router();

  /**
   * SSE stream: LangGraph protocol events (`graph`), LLM token deltas (`token`),
   * HITL (`interrupt` with proposed profile + email), terminal `completed`.
   */
  r.post("/chat", async (req, res, next) => {
    try {
      const body = req.body as {
        threadId?: string;
        message?: string;
        companyId?: string;
      };

      if (!body.threadId || typeof body.threadId !== "string") {
        res.status(400).json({ ok: false, error: "threadId (string) is required" });
        return;
      }
      if (!body.message || typeof body.message !== "string") {
        res.status(400).json({ ok: false, error: "message (string) is required" });
        return;
      }

      const input = {
        messages: [new HumanMessage(body.message)],
        ...(body.companyId ? { companyId: body.companyId } : {}),
      };

      await streamGraphSSE({
        res,
        graph,
        threadId: body.threadId,
        input,
      });
    } catch (e) {
      if (res.headersSent) {
        console.error("[chat] POST /chat error after SSE headers sent", e);
        safeEndSse(res);
        return;
      }
      next(e);
    }
  });

  /** Resume after `hitl_review` interrupt; same SSE shape as `POST /api/chat`. */
  r.post("/chat/resume", async (req, res, next) => {
    try {
      const body = req.body as {
        threadId?: string;
        decision?: HitlResumePayload["decision"];
        feedback?: string;
      };

      if (!body.threadId || typeof body.threadId !== "string") {
        res.status(400).json({ ok: false, error: "threadId (string) is required" });
        return;
      }
      if (body.decision !== "approve" && body.decision !== "reject") {
        res.status(400).json({ ok: false, error: "decision must be approve | reject" });
        return;
      }

      const resume: HitlResumePayload = {
        decision: body.decision,
        ...(body.feedback !== undefined && body.feedback !== ""
          ? { feedback: body.feedback }
          : {}),
      };

      await streamGraphSSE({
        res,
        graph,
        threadId: body.threadId,
        input: new Command({ resume }),
      });
    } catch (e) {
      if (res.headersSent) {
        console.error("[chat] POST /chat/resume error after SSE headers sent", e);
        safeEndSse(res);
        return;
      }
      next(e);
    }
  });

  return r;
}
