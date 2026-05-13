# Firebase (SuperFunnel)

## 1. Console setup

1. Create a project at [Firebase Console](https://console.firebase.google.com/).
2. Enable **Firestore** (create database; production or test mode for dev — align with rules below).
3. Register a **Web** app (</> icon). Copy the `firebaseConfig` object — you will map each key to `VITE_*` vars (step 2).

## 2. Web env (`apps/web/.env.local`)

Create **`apps/web/.env.local`** (gitignored). Vite only loads env files from **`apps/web/`**, not the repo root.

| Firebase Console (`firebaseConfig`) | Env variable in `.env.local` |
|-----------------------------------|------------------------------|
| `apiKey` | `VITE_FIREBASE_API_KEY` |
| `authDomain` | `VITE_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `VITE_FIREBASE_PROJECT_ID` |
| `storageBucket` | `VITE_FIREBASE_STORAGE_BUCKET` |
| `messagingSenderId` | `VITE_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `VITE_FIREBASE_APP_ID` |
| `measurementId` (if shown) | `VITE_FIREBASE_MEASUREMENT_ID` |

**Minimum to boot the client:** `VITE_FIREBASE_API_KEY` + `VITE_FIREBASE_PROJECT_ID`.  
Filling the rest matches the Console snippet and avoids subtle runtime issues.

Restart **`npm run dev`** (or `npm run dev:web`) after editing `.env.local`.

## 3. Firestore rules

This repo ships **`firestore.rules`**:

- **`companies/{companyId}`** — `allow read: if true` (dashboard demo); **`write` denied** for clients.
- Everything else — deny.

Deploy so the browser listener matches production behavior:

```bash
cd firebase
firebase login
firebase use --add YOUR_PROJECT_ID   # creates/updates .firebaserc (often gitignored locally)
firebase deploy --only firestore:rules
```

`firebase.json` in this folder points at `firestore.rules`.

## 4. Server / Admin (writes after HITL)

Client SDK does **not** write companies docs in this phase. For future **`apply_commit`** → Firestore:

1. IAM → Service accounts → generate JSON key (keep **outside** git).
2. In **`apps/server/.env`** set `GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/key.json`  
   (see `apps/server/.env.example`).

## 5. Data shape

Collection: **`companies/{companyId}`** — TypeScript shape: `CompanyDocument` in `@superfunnel/shared`.
