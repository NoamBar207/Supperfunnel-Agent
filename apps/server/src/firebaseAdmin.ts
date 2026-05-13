import admin from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import type { CompanyProfile, EmailDraft } from "@superfunnel/shared";

let firestoreCache: FirebaseFirestore.Firestore | null | undefined;

/** Lazily init Admin SDK when `GOOGLE_APPLICATION_CREDENTIALS` points at a service-account JSON file. */
export function getFirestoreOrNull(): FirebaseFirestore.Firestore | null {
  if (firestoreCache !== undefined) return firestoreCache;

  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (!credPath) {
    firestoreCache = null;
    return null;
  }

  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
      });
    }
    firestoreCache = admin.firestore();
    return firestoreCache;
  } catch (err) {
    console.warn("[firebase-admin] initialization failed:", err);
    firestoreCache = null;
    return null;
  }
}

/**
 * Upserts `companies/{companyId}` after HITL approval (Admin SDK bypasses security rules).
 */
export async function persistApprovedCompany(
  db: FirebaseFirestore.Firestore,
  params: {
    companyId: string;
    displayName: string;
    domain?: string;
    profile: CompanyProfile;
    emailDraft: EmailDraft;
  },
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { companyId, displayName, domain, profile, emailDraft } = params;
  const ref = db.collection("companies").doc(companyId);

  try {
    const snap = await ref.get();
    const now = Date.now();
    const prev = snap.data();
    const createdAtMs = typeof prev?.createdAtMs === "number" ? prev.createdAtMs : now;

    await ref.set(
      {
        name: displayName,
        ...(domain ? { domain } : {}),
        status: "idle",
        profile,
        emailDraft,
        pendingApproval: null,
        updatedAtMs: now,
        createdAtMs,
        lastError: FieldValue.delete(),
      },
      { merge: true },
    );

    console.info("[apply_commit] Firestore write ok", { companyId });
    return { ok: true };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[apply_commit] Firestore write failed", { companyId, message });
    return { ok: false, message };
  }
}
