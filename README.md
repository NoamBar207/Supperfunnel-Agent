# Superfunnel

Monorepo: **web** (Vite + React) and **server** (Express + LangGraph).

## Prerequisites

- **Node.js** ≥ 20.18 ([`package.json`](./package.json) `engines`)

## Install

From the repository root:

```bash
npm install
```

## Environment

**Server** — copy [`apps/server/.env.example`](./apps/server/.env.example) to `apps/server/.env` and set at least:

- `GOOGLE_API_KEY` — Gemini / Google GenAI
- `TAVILY_API_KEY` — Tavily search
- `GOOGLE_APPLICATION_CREDENTIALS` — absolute path to your Firebase service account JSON (for Firestore; keep the file out of git)

**Web** — copy [`apps/web/.env.example`](./apps/web/.env.example) to `apps/web/.env.local` and add your Firebase `VITE_*` values (Vite only reads env from the web app directory).

## Run (development)

**Both apps** (web + API):

```bash
npm run dev
```

**Separately:**

```bash
npm run dev:web     # frontend
npm run dev:server  # API
```

- **API** listens on **http://localhost:3001** (override with `PORT` in `apps/server/.env`).
- **Web** uses the default Vite dev URL (usually **http://localhost:5173**). Requests to `/api` are proxied to the server ([`apps/web/vite.config.ts`](./apps/web/vite.config.ts)).

If the UI cannot reach the API, set `VITE_API_BASE_URL=http://localhost:3001` in `apps/web/.env.local`.

## Build

```bash
npm run build
```
