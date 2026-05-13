---
name: SuperFunnel Full Build
overview: "End-to-end plan for a local-only SuperFunnel app: Vite/React/shadcn UI, Express AI server with LangGraph + Tavily + Gemini, Firestore sync, and HITL via LangGraph interrupt. Steps 3–5 complete through React dashboard + SSE chat + HITL panel; next: Admin Firestore writes + polish."
todos:
  - id: skeleton
    content: Scaffold apps/web (Vite React TS shadcn) + apps/server (Express TS) + shared types
    status: completed
  - id: firebase
    content: Firebase project + Firestore rules; Admin SDK server writes after HITL (client listeners done)
    status: pending
  - id: langgraph-core
    content: "Implement graph: State, nodes router→research→profile→email→hitl→apply/revise, checkpointer"
    status: completed
  - id: hitl-api
    content: SSE/chat API + resume endpoint wiring LangGraph interrupt/resume payloads
    status: completed
  - id: web-search
    content: Integrate Tavily or Firecrawl tool with limits and grounding in prompts
    status: completed
  - id: step3-gemini-llm
    content: "Gemini ChatGoogleGenerativeAI for build_profile + draft_email (Zod extraction.ts); GOOGLE_API_KEY"
    status: completed
  - id: ui
    content: Chat UI + dashboard with real-time onSnapshot; Approve/Reject HITL panel
    status: completed
  - id: polish
    content: Errors, status fields, README and local run instructions
    status: pending
isProject: false
---

# Session handoff notes (2026-05-13)

- **Steps 4–5 shipped:** `POST /api/chat` + `POST /api/chat/resume` SSE (`apps/server/src/routes/chat.ts`); React dashboard + chat + HITL (`apps/web/src/App.tsx`, `components/dashboard/*`, `components/chat/AgentChat.tsx`, `lib/sse/*`). Firestore rules allow **read** on `companies/{id}` for dashboard demo (`firebase/firestore.rules`); **Admin persist after approve** still TODO.
- **Prior:** Step 3 Tavily + Gemini complete; `apply_commit` still mock log only.

---

# Session handoff notes (2026-05-12)

- **Step 3 is finished:** Tavily (`TAVILY_API_KEY`) for `research_collect`; Gemini (`ChatGoogleGenerativeAI`, `GOOGLE_API_KEY`, optional `GEMINI_MODEL`) for structured profile + email via `apps/server/src/graph/llm/gemini.ts` and `schemas/extraction.ts`. Human-in-the-loop **`interrupt`** in `hitl_review` unchanged; **`apply_commit`** still mock console log (no Firestore Admin yet).  
- **Docs synced in** `.cursor/project_context.md` (section **Latest session handoff**).  
- **Next agent:** implement Phase B Firestore + real persist after approve; then SSE + React chat/HITL UI (`hitl-api` + `ui` todos).

---

# SuperFunnel B2B Outbound — Full Plan and LangGraph Architecture (Step 1)

## High-level build plan (start to finish)

### Phase A — Monorepo / project skeleton

1. **Scaffold** a small repo with two packages or folders: `apps/web` (Vite + React + TS) and `apps/server` (Node + Express + TS). Use a single root `package.json` with workspaces *or* two independent packages—your choice; keep shared types in `packages/shared` if you want one source of truth for `CompanyProfile`, API DTOs, and Firestore document shapes.
2. **Environment**: `.env` / `.env.local` for Firebase client config (public) vs server secrets (`GOOGLE_API_KEY` for Gemini, `TAVILY_API_KEY`, optional `GEMINI_MODEL`). Document that only the server loads provider keys.
3. **Firebase**: Create a Firebase project; enable Firestore. Define collections (e.g. `companies/{companyId}` with nested or subcollection `runs` if you want history). Security rules: for a home assignment, start with locked-down rules and use the **Firebase Admin SDK on the server** for writes triggered after HITL approval (recommended), while the client uses listeners for reads (and optionally limited client writes if you allow edits).

### Phase B — Data model and real-time dashboard

1. **Firestore schema** (illustrative):
  - `companies/{id}`: `name`, `domain`, `status`, `profile` (map/object), `emailDraft` (map: `subject`, `body`, `suggestedTrigger`, `rationale`), `lastUpdatedAt`, `agentThreadId`, `pendingApproval` (optional blob for UI).
  - Index fields you filter on (`status`, `updatedAt`).
2. **Dashboard UI**: List companies (query + listener on collection or user-scoped subtree). Detail view: subscribe to `doc(companyId)` with `onSnapshot`; render structured profile + email panels.
3. **Chat UI**: Thread per “session” or per `companyId`; messages drive the server graph.

### Phase C — Express AI server (LangGraph + tools)

1. **HTTP API** (minimal surface):
  - `POST /api/chat` or `POST /api/agent/message` — body: `threadId`, `companyId` (optional), `message`, `resume` payload (for HITL).
  - **Streaming** (recommended): SSE or chunked JSON for token/tool events; separate channel or final event for `interrupt` payload so the UI can flip to Approve/Reject.
  - Optional: `GET /api/health`.
2. **Web search tool**: Wrap **Tavily** or **Firecrawl** in a LangChain/LangGraph tool; enforce timeouts, max results, and prompt-level grounding rules.
3. **LangGraph**: Compile graph with a **checkpointer** (e.g. in-memory for local dev; Postgres/SQLite if you need durability—optional for assignment). Pass `thread_id` from client so interrupts/resumes line up.
4. **Persistence policy**: **No Firestore writes** for authoritative `profile` / `emailDraft` except from the node(s) after successful HITL approval (see Step 1 architecture below). You may still write lightweight `status`/`log` events if desired—keep that explicit so you do not accidentally bypass HITL.

### Phase D — Human-in-the-loop (mandatory)

1. **Interrupt contract**: When the graph reaches the review gate, return to the client a structured payload: proposed `profile`, proposed `emailDraft`, diff summary, `threadId`, `checkpoint`/`interrupt` id as needed by your stack.
2. **UI**: “Approve” sends `resume` with `{ decision: "approve" }`; “Reject” sends `{ decision: "reject", feedback?: string }`. Server calls graph `Command.resume` / equivalent API for **[LangGraph.js Interrupts](https://langchain-ai.github.io/langgraphjs/how-tos/human-in-the-loop/)** with the user’s value.
3. **Reject path**: Route to a node that incorporates feedback and regenerates (profile/email) without persisting until the next successful approval.

### Phase E — Polish and assignment narrative

1. **Auth** (optional): Anonymous Firebase auth or skip for local demo; if skipped, use a fixed `ownerId` in paths.
2. **Error handling**: Tool failures, rate limits, empty search results → agent explains and asks for clarification.
3. **README**: architecture diagram, how to run web + server, where secrets go, how HITL works, Firestore structure.

---

## Step 1 (detailed) — LangGraph architecture

### Design goals

- Single **authoritative checkpointed state** for: conversation, research artifacts, structured profile, email draft, and control flags for routing after HITL.
- **Exactly one primary interrupt gate** before committing “significant” profile changes and the final email draft to Firestore (satisfies the assignment; see “Optional refinement” below for split gates).

### `State` (TypeScript shape — conceptual)

Use a **channels** pattern appropriate for LangGraph.js (`Annotation.Root` or `MessagesAnnotation` + custom fields). Conceptual fields:


| Field            | Purpose                                                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `messages`       | Chat history for the conversational agent (user + assistant + tool messages).                                                                                              |
| `companyId`      | Firestore document id (create early or map from name/domain).                                                                                                              |
| `companyKey`     | Normalized `name` / `domain` for research queries.                                                                                                                         |
| `researchNotes`  | Raw/search-normalized facts: URLs, snippets, citations (optional but helps auditability).                                                                                  |
| `profile`        | Current **committed** profile in the graph (what was last approved), structured: e.g. `technologies[]`, `keyPeople[]`, `recentNews[]`, `summary`, `risksOrUnknowns`.       |
| `profilePending` | **Candidate** profile produced by research/revision (pre-approval).                                                                                                        |
| `emailDraft`     | **Candidate** email: `subject`, `body`, `suggestedTrigger`, `triggerRationale`.                                                                                            |
| `hitl`           | Small struct: `phase` (`"idle" | "awaiting_approval"`), `proposalVersion` (monotonic int), `lastDecision` (`approve/reject`), `userFeedback` (string from resume payload). |
| `routing`        | Optional enum for conditional edges: e.g. `nextStep`, `rejectTarget` (`revise_profile` vs `revise_email`).                                                                 |
| `errors`         | Collect non-fatal tool/parse errors for the model to self-correct.                                                                                                         |


**Why both `profile` and `profilePending`:** lets the dashboard show “current saved” via Firestore while the graph holds “proposed” edits in checkpoint state until approval—clear separation for HITL and for “user asked to rewrite email only.”

### Nodes (exact responsibilities)

1. `**router_intent`**
  - Parses the latest user message (and optional `resume` metadata).  
  - Decides: new company research vs follow-up edit vs post-resume continuation.  
  - Sets `companyKey` / ensures `companyId`.
2. `**research_collect**`
  - Calls Tavily/Firecrawl tools; appends tool messages; fills `researchNotes`.
3. `**build_profile**`
  - LLM converts `researchNotes` → structured `profilePending` (does **not** overwrite `profile` yet).
4. `**draft_email`**
  - LLM uses `profilePending` (fall back to `profile`) → `emailDraft`.
5. `**hitl_review` (INTERRUPT NODE)**
  - Assembles a **proposal snapshot**: `{ profilePending, emailDraft, companyId }`.  
  - Calls `**interrupt(...)`** with that payload (this is the **Human-in-the-Loop pause**).  
  - On resume: read `HumanResponse` / resume value: **Approve** vs **Reject** (+ optional feedback).
6. `**apply_commit`** *(runs only after approve)*
  - Promote `profilePending` → `profile`.  
  - Perform **Firestore write** of authoritative `profile` + `emailDraft` (+ metadata).  
  - Append an assistant message confirming what was saved.
7. `**revise_after_reject*`* *(runs only after reject)*
  - Consumes `userFeedback`; optionally branches:  
    - light tweak → `draft_email` only, or  
    - material profile change → `build_profile` → `draft_email`.
  - Routes back to `**hitl_review*`* (next `proposalVersion++`).
8. `**respond_chat**` *(optional but practical)*
  - For pure Q&A turns (“explain the news”) that should **not** trigger a persistence proposal; either skip persistence nodes or short-circuit to END.

> **Placement rule:** `interrupt` lives **only** in `hitl_review`, immediately **before** `apply_commit`. No other node writes the structured profile or email to Firestore as “final.”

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



**Conditional routing detail:**

- After `hitl_review` **returns from** `interrupt`, branch on resume value:
  - **Approve** → `apply_commit` → END.
  - **Reject** → `revise_after_reject` → (subgraph loop) → eventually `hitl_review` again.

### Sync with the React dashboard

- **During** research/draft (pre-interrupt): optional ephemeral Firestore `status` fields (`researching`, `drafting`) if you want live UX—keep **non-authoritative** to stay faithful to HITL.
- **After** `apply_commit`: Firestore `profile` + `emailDraft` update; dashboard `onSnapshot` updates automatically.

### Optional refinement (if graders expect two separate approvals)

- Insert a **first** `interrupt` after `build_profile` (“approve profile”), then `draft_email`, then a **second** `interrupt` (“approve email”). This is more complex for UX and state; the single gate above is usually clearer and still meets “before saves email **or** overwrites profile” if both writes happen together in `apply_commit`.

### Implementation notes (when you code later)

- **Checkpointing**: required for `interrupt`/`resume` with stable `thread_id`.  
- **Server owns** all LLM + tool + Firestore Admin writes post-approval.  
- **Client** sends plain user text + structured resume payloads; never send API keys.

---

## Suggested implementation order (after agreement)

1. ~~Lock **Firestore** schema + TS types (`packages/shared`).~~ **Done**
2. ~~Build **Express** + LangGraph skeleton with **memory checkpointer** and mock tool.~~ **Done**
3. ~~Add **real Tavily/Firecrawl** tool + profile/email prompts.~~ **Done** (Tavily only)
4. ~~Wire **interrupt → UI** via SSE + resume endpoint.~~ **Done** (`apps/server/src/routes/chat.ts`)
5. ~~Build **dashboard** listeners; then **chat** UI.~~ **Done** (`apps/web`)
6. **Next:** Hardening + Admin Firestore persist after HITL approve + README.

