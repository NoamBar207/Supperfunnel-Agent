import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app'
import { getFirestore, type Firestore } from 'firebase/firestore'

export type FirebaseClients = { app: FirebaseApp; db: Firestore }

let cached: FirebaseClients | null | undefined

function readWebConfig(): FirebaseOptions | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim()
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()

  if (!apiKey || !projectId) {
    return null
  }

  const opts: FirebaseOptions = {
    apiKey,
    projectId,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim(),
  }

  return opts
}

/**
 * Initializes the Firebase web app + Firestore when **both** `VITE_FIREBASE_API_KEY` and
 * `VITE_FIREBASE_PROJECT_ID` are set in `apps/web/.env.local`. Other `VITE_FIREBASE_*`
 * keys should match the snippet from the Firebase Console (see `firebase/README.md`).
 *
 * No Auth yet — dashboard relies on Firestore rules allowing `companies/{id}` reads.
 */
export function getFirebase(): FirebaseClients | null {
  if (cached !== undefined) return cached

  const config = readWebConfig()
  if (!config) {
    cached = null
    return null
  }

  /** Avoid duplicate `[DEFAULT]` app on Vite HMR / repeated init (singleton per tab). */
  const app = getApps().length > 0 ? getApp() : initializeApp(config)
  cached = { app, db: getFirestore(app) }
  return cached
}
