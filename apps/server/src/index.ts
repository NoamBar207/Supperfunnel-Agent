import "dotenv/config";
import cors from "cors";
import express from "express";
import type { CompanyDocument } from "@superfunnel/shared";
import { buildSuperFunnelGraph } from "./graph/buildGraph.js";
import { createAgentRouter } from "./routes/agent.js";
import { createChatRouter } from "./routes/chat.js";

const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const superFunnelGraph = buildSuperFunnelGraph();
app.use("/api", createAgentRouter(superFunnelGraph));
app.use("/api", createChatRouter(superFunnelGraph));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "superfunnel-server", time: new Date().toISOString() });
});

/** Example typed payload shape for future Firestore writes (Phase B+). */
app.get("/api/schema-example", (_req, res) => {
  const example: CompanyDocument = {
    name: "Example Corp",
    status: "idle",
    profile: null,
    emailDraft: null,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
  res.json({ example });
});

app.listen(PORT, () => {
  console.info(`SuperFunnel server listening on http://localhost:${PORT}`);
});
