# SuperFunnel — Project context & handoff

This file preserves the **agreed high-level plan**, **LangGraph architecture (Step 1 design)**, and a **progress log** so new chat sessions or agents can resume quickly.

**Maintenance:** After each **completed** project step (phase, milestone, or agreed “step”), append a short dated bullet under [Progress Log](#progress-log).

---

## Product summary

**SuperFunnel B2B Outbound Profiler & Email Agent** — local-only stack:

- **Frontend:** React (Vite) + TypeScript + shadcn/ui  
- **Backend:** Node.js / Express — AI logic and secrets stay on the server  
- **Data:** Firebase Firestore + real-time listeners  
- **Agent:** LangGraph + web search (Tavily or Firecrawl)  
- **No Vercel** — run web + server locally  

**Two synchronized surfaces:**

1. **Agent (chat):** user asks to research a company → web search → structured **Company Profile** → draft **cold email** + suggested **trigger/time to send** → user can refine profile or rewrite email via chat.  
2. **Dashboard:** list researched companies; detail view shows full profile + email; updates live via Firestore.

**Human-in-the-loop (required):** LangGraph **`interrupt`** before committing authoritative `profile` / `emailDraft` to Firestore. UI shows **Approve / Reject**; graph **resumes** only after approval (then persist).

---

## High-level build plan (start to finish)

### Phase A — Monorepo / project skeleton

1. **Scaffold** `apps/web` (Vite + React + TS) and `apps/server` (Node + Express + TS); root workspaces; optional `packages/shared` for `CompanyProfile`, API DTOs, Firestore shapes.  
2. **Environment:** `.env` / `.env.local` — Firebase **client** config (public `VITE_*`) vs **server-only** secrets (**`GOOGLE_API_KEY`** for Gemini, **`TAVILY_API_KEY`**, optional **`GEMINI_MODEL`**). Never expose provider keys to the browser. *(OpenAI is not used.)*  
3. **Firebase:** Create project; enable Firestore; collection e.g. `companies/{companyId}`. Start with restrictive rules; prefer **Firebase Admin SDK on the server** for writes after HITL; client uses listeners for reads (optional limited client writes later).

### Phase B — Data model and real-time dashboard

1. **Firestore schema (illustrative):**  
   `companies/{id}`: `name`, `domain`, `status`, `profile`, `emailDraft` (subject, body, suggestedTrigger, rationale), `lastUpdatedAt`, `agentThreadId`, optional `pendingApproval` for UI.  
   Index fields you filter on (`status`, `updatedAt`).  
2. **Dashboard UI:** list companies (query + listener); detail: `onSnapshot` on `doc(companyId)`; show profile + email.  
3. **Chat UI:** thread per session or `companyId`; messages drive the server graph.

### Phase C — Express AI server (LangGraph + tools)

1. **HTTP API:** e.g. `POST /api/chat` or `POST /api/agent/message` — body: `threadId`, `companyId` (optional), `message`, `resume` (HITL). Prefer **streaming** (SSE / chunked JSON) including a distinct event when `interrupt` fires so the UI can show Approve/Reject. Optional `GET /api/health`.  
2. **Web search tool:** wrap **Tavily** or **Firecrawl**; timeouts, max results, grounding in prompts.  
3. **LangGraph:** compile with a **checkpointer** (in-memory for local dev; optional SQLite/Postgres for durability). Stable **`thread_id`** from client for interrupt/resume.  
4. **Persistence policy:** no authoritative Firestore writes for `profile` / `emailDraft` except **after** successful HITL approval (see architecture below). Optional non-authoritative `status` updates only if explicitly allowed.

### Phase D — Human-in-the-loop (mandatory)

1. **Interrupt contract:** when the graph hits the review gate, send client a structured payload: proposed `profile`, proposed `emailDraft`, diff/summary, `threadId`, and whatever checkpoint/interrupt metadata LangGraph.js needs.  
2. **UI:** Approve → `resume` with `{ decision: "approve" }`; Reject → `{ decision: "reject", feedback?: string }`. Server uses LangGraph.js **[interrupt / resume](https://langchain-ai.github.io/langgraphjs/how-tos/human-in-the-loop/)** with that value.  
3. **Reject path:** node consumes feedback; regenerate profile and/or email **without** final persist until next approval.

### Phase E — Polish

1. **Auth (optional):** anonymous Firebase or fixed `ownerId` in paths for demo.  
2. **Errors:** tool failures, rate limits, empty results → agent explains and recovers.  
3. **README:** architecture, run instructions, secrets, HITL, Firestore layout.

---

## Step 1 (detailed) — LangGraph architecture (agreed design)

### Design goals

- Single **checkpointed state** for conversation, research artifacts, structured profile, email draft, and HITL routing.  
- **One primary interrupt gate** before committing “significant” profile + final email to Firestore (optional second interrupt later if graders want separate profile vs email approval).

### `State` (conceptual TypeScript / LangGraph.js)

Use `Annotation.Root` or `MessagesAnnotation` + custom fields. Fields:

| Field | Purpose |
|--------|---------|
| `messages` | Chat history (user, assistant, tool). |
| `companyId` | Firestore document id. |
| `companyKey` | Normalized name/domain for search. |
| `researchNotes` | Raw facts, URLs, snippets, citations. |
| `profile` | Last **approved** profile in graph (`technologies`, `keyPeople`, `recentNews`, `summary`, `risksOrUnknowns`, etc.). |
| `profilePending` | **Candidate** profile from research/revision (pre-approval). |
| `emailDraft` | **Candidate** email: `subject`, `body`, `suggestedTrigger`, `triggerRationale`. |
| `hitl` | e.g. `phase` (`idle` \| `awaiting_approval`), `proposalVersion`, `lastDecision`, `userFeedback` from resume. |
| `routing` | Optional: `nextStep`, `rejectTarget` (`revise_profile` vs `revise_email`). |
| `errors` | Non-fatal tool/parse errors for self-correction. |

**Rationale for `profile` vs `profilePending`:** Firestore reflects last saved truth; checkpoint holds proposed edits until HITL approves.

### Nodes

1. **`router_intent`** — Parse latest user message / resume metadata; route: new research vs follow-up vs resume; set `companyKey` / `companyId`.  
2. **`research_collect`** — Tavily/Firecrawl tools; tool messages; fill `researchNotes`.  
3. **`build_profile`** — LLM: `researchNotes` → structured `profilePending` (does **not** overwrite `profile`).  
4. **`draft_email`** — LLM: `profilePending` (fallback `profile`) → `emailDraft`.  
5. **`hitl_review` (INTERRUPT NODE)** — Build proposal `{ profilePending, emailDraft, companyId }`; call **`interrupt(...)`**; on resume, read approve/reject + feedback.  
6. **`apply_commit`** *(after approve)* — Promote `profilePending` → `profile`; **Firestore write** of authoritative `profile` + `emailDraft`; assistant confirmation message.  
7. **`revise_after_reject`** *(after reject)* — Use `userFeedback`; branch to `draft_email` only or `build_profile` → `draft_email`; loop back to **`hitl_review`** with `proposalVersion++`.  
8. **`respond_chat`** *(optional)* — Pure Q&A without persistence proposal; shortcut to END.

**Rule:** **`interrupt` only in `hitl_review`**, immediately before **`apply_commit`**. No other node may write final profile/email to Firestore.

### Edges (control flow)

```mermaid
flowchart TD
  START[START] --> router_intent
  router_intent -->|new_research_or_full_refresh| research_collect
  router_intent -->|chat_only| respond_chat
  router_intent -->|resume_after_hitl| hitl_review
  research_collect --> build_profile
  build_profile --> draft_email
  draft_email --> hitl_review
  hitl_review -->|approve| apply_commit
  hitl_review -->|reject| revise_after_reject
  apply_commit --> END_NODE[END]
  respond_chat --> END_NODE
  revise_after_reject -->|needs_profile_work| build_profile
  revise_after_reject -->|email_only| draft_email
```

After **`interrupt`**: **Approve** → `apply_commit` → END; **Reject** → `revise_after_reject` → eventually **`hitl_review`** again.

### Dashboard sync

- **Pre-interrupt:** optional ephemeral Firestore `status` (`researching`, `drafting`) — non-authoritative.  
- **Post-`apply_commit`:** authoritative `profile` + `emailDraft`; dashboard updates via `onSnapshot`.

### Optional refinement

Two interrupts: after `build_profile`, then after `draft_email`. More complex; single gate + joint commit in `apply_commit` usually suffices.

### Implementation notes

- **Checkpointing** required for `interrupt` / `resume` + stable `thread_id`.  
- **Server:** LLM, tools, Admin writes after approval.  
- **Client:** messages + resume payloads only — **no API keys.**

### Backend implementation status (LangGraph + tools)

- **Graph code:** `apps/server/src/graph/` — `state.ts`, `buildGraph.ts`, `nodes.ts`, `tools/tavilySearch.ts` (real **Tavily**), `llm/gemini.ts` (**`ChatGoogleGenerativeAI`** profile + email), `schemas/extraction.ts` (Zod for structured output).
- **Secrets:** `GOOGLE_API_KEY`, `TAVILY_API_KEY` in `apps/server/.env`; optional `GEMINI_MODEL`. No OpenAI.
- **HTTP:** `POST /api/agent/message` (JSON invoke); **`POST /api/chat`** + **`POST /api/chat/resume`** (**SSE** via `apps/server/src/routes/chat.ts`). Stable `thread_id` + checkpointer for interrupt/resume.
- **`apply_commit`:** still MOCK Firestore log only (Admin SDK later).

### Frontend implementation status (`apps/web`)

- **Dashboard:** `onSnapshot` on `companies` — `hooks/useCompaniesListener.ts`; containers `components/dashboard/CompanyList.tsx`, `CompanyDetail.tsx`; presentational cards under `components/dashboard/components/`.
- **Agent chat + HITL:** POST SSE `src/lib/sse/consumePostSse.ts`, `src/lib/superfunnelChat.ts`; container `components/chat/AgentChat.tsx`; leaf widgets under `components/chat/components/`; session hook `hooks/useAgentChatSession.ts` (Approve / Reject → `/api/chat/resume`).
- **API base:** Vite dev proxies `/api` → Express; optional `VITE_API_BASE_URL` in `src/lib/apiBase.ts`.
- **Firestore rules (repo):** `firebase/firestore.rules` allows **read** on `companies/{id}` for local dashboard demo; writes remain denied client-side until Admin writes land.

---

## Suggested implementation order (after agreement)

1. ~~Lock Firestore schema + TS types (`packages/shared`).~~ **Done** (baseline types in `packages/shared`; can extend with Firestore helpers in Phase B).  
2. ~~Express + LangGraph skeleton + memory checkpointer + mock tool.~~ **Done** (mock search superseded by Tavily in Step 3).  
3. ~~Real Tavily + LLM profile/email prompts.~~ **Done — Step 3** (Tavily + **Gemini** `ChatGoogleGenerativeAI`; Firecrawl not implemented).  
4. ~~Interrupt → UI (SSE + resume endpoint).~~ **Done — Step 4** (`POST /api/chat`, `POST /api/chat/resume`).  
5. ~~Dashboard listeners; chat UI.~~ **Done — Step 5** (React + Firestore listeners + HITL panel).  
6. **Next:** Admin Firestore persist after approve + hardening + README.

---

## Latest session handoff (next agent)

**Last updated:** 2026-05-13

### Step 5 — **COMPLETE** (frontend)

| Criterion | Status |
|-----------|--------|
| Dashboard: Firestore `onSnapshot` on `companies` | Done — `hooks/useCompaniesListener.ts`, modular dashboard components under `components/dashboard/` |
| Chat → Express SSE | Done — `lib/sse/consumePostSse.ts`, `lib/superfunnelChat.ts`, `POST /api/chat` |
| HITL Approve / Reject → resume SSE | Done — `HitlApprovalPanel` + `POST /api/chat/resume` |
| Backend graph untouched this step | Yes — server graph files unchanged |
| Firestore population after approve | Still **mock** `apply_commit` — dashboard fills once Admin writes exist |

### Step 4 recap — **COMPLETE** (SSE API)

- **`apps/server/src/routes/chat.ts`**: SSE events `graph`, `token`, `interrupt`, `completed`, `error`; shared **`pickPublicState`** in `graph/publicState.ts`.

### Commands & contract (reminder)

- Full stack: `npm run dev` (Vite + Express). Web uses **`/api`** proxy to `:3001`.  
- **SSE:** `POST /api/chat` `{ threadId, message, companyId? }`; **`POST /api/chat/resume`** `{ threadId, decision, feedback? }`.  
- **JSON (non-stream):** `POST /api/agent/message` (unchanged).  
- **Firestore demo reads:** deploy **`firebase/firestore.rules`** (repo allows read on `companies/{id}`); set **`VITE_FIREBASE_*`** in `apps/web/.env.local`.

### Recommended next steps

1. **Admin SDK:** real **`apply_commit`** writes to `companies/{companyId}` after HITL approve.  
2. **Polish:** README, error UX, optional Firecrawl.

---

## Progress Log

| Date | Step / milestone | Notes |
|------|------------------|--------|
| 2026-05-12 | Planning | Product phases + LangGraph Step 1 design agreed; captured in this file. |
| 2026-05-12 | Step 1 — LangGraph **implementation** | Server graph matches architecture: all nodes/edges, `interrupt` in `hitl_review`, `MemorySaver`. |
| 2026-05-12 | **Step 3 — DONE** — Tavily + Gemini | `TavilySearch` + `ChatGoogleGenerativeAI` + `schemas/extraction.ts`; interrupt/resume unchanged; session handoff written above. |
| 2026-05-12 | Phase 2 (impl. order) — Backend skeleton | Express `POST /api/agent/message`; LangGraph + HITL; live search + Gemini (Step 3). |
| 2026-05-12 | Phase A — Monorepo skeleton | Root workspaces, `apps/web` (Vite 6 + React + shadcn), `apps/server` (Express), `packages/shared`, env examples, Firestore rules placeholder, `/api` proxy + health. |
| 2026-05-12 | Handoff file | Added `.cursor/project_context.md`; future steps: append one row per completed step. |
| 2026-05-13 | **Step 4 — SSE API** | `POST /api/chat` + `POST /api/chat/resume` streaming LangGraph v3 + HITL payloads (`routes/chat.ts`). |
| 2026-05-13 | **Step 5 — React UI** | Dashboard Firestore listeners + chat SSE + Approve/Reject panel (`apps/web`); rules: read `companies/*`. |

---

## Next suggested focus

- **Admin Firestore writes** from `apply_commit` after HITL approve (dashboard then shows real data).  
- **Polish:** README, timeouts, richer error handling.  
- **Optional:** Firecrawl as alternate search tool.
