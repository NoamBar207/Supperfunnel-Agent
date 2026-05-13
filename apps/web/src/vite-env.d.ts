/// <reference types="vite/client" />

/**
 * Declares env vars consumed by the web app (`import.meta.env`).
 * Copy values from Firebase Console → Project settings → Your apps → Web app config.
 */
interface ImportMetaEnv {
  /** Required with `VITE_FIREBASE_PROJECT_ID` for `getFirebase()` to initialize. */
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  /** Optional; only if you enabled Google Analytics on the web app. */
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string
  /** Optional; defaults to same-origin `/api` (Vite proxy). Set when API is on another origin. */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
