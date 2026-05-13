import type { CompanyDocument } from "@superfunnel/shared"
import {
  collection,
  type DocumentData,
  type Firestore,
  onSnapshot,
  type QuerySnapshot,
} from "firebase/firestore"
import { useEffect, useMemo, useState } from "react"

function toMillis(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (v && typeof v === "object" && "toMillis" in v && typeof (v as { toMillis: () => number }).toMillis === "function") {
    try {
      return (v as { toMillis: () => number }).toMillis()
    } catch {
      /* ignore */
    }
  }
  return Date.now()
}

/** Normalize Firestore document → shared `CompanyDocument` shape (best-effort). */
export function normalizeCompanyDoc(id: string, raw: DocumentData): CompanyDocument {
  return {
    name: typeof raw.name === "string" ? raw.name : id,
    domain: typeof raw.domain === "string" ? raw.domain : undefined,
    status: raw.status ?? "idle",
    profile: raw.profile ?? null,
    emailDraft: raw.emailDraft ?? null,
    pendingApproval: raw.pendingApproval ?? null,
    agentThreadId: typeof raw.agentThreadId === "string" ? raw.agentThreadId : undefined,
    lastError: typeof raw.lastError === "string" ? raw.lastError : undefined,
    createdAtMs: raw.createdAtMs !== undefined ? toMillis(raw.createdAtMs) : toMillis(raw.createdAt),
    updatedAtMs: raw.updatedAtMs !== undefined ? toMillis(raw.updatedAtMs) : toMillis(raw.updatedAt),
  }
}

function snapshotToRows(snap: QuerySnapshot): { id: string; doc: CompanyDocument }[] {
  const rows = snap.docs.map((d) => ({
    id: d.id,
    doc: normalizeCompanyDoc(d.id, d.data()),
  }))
  rows.sort((a, b) => b.doc.updatedAtMs - a.doc.updatedAtMs)
  return rows
}

export function useCompaniesListener(db: Firestore | null) {
  const [rows, setRows] = useState<{ id: string; doc: CompanyDocument }[]>([])
  const [loading, setLoading] = useState(Boolean(db))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!db) return undefined

    /* Optimistic UI before first snapshot; callbacks own subsequent updates. */
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Firestore listener bootstrap
    setLoading(true)
    setError(null)

    /**
     * Skip redundant React updates: Firestore can emit snapshots where `docChanges()` is empty
     * (e.g. metadata / resume). Those still show as channel traffic but should not re-render.
     */
    let sawSnapshot = false

    const unsub = onSnapshot(
      collection(db, "companies"),
      (snap) => {
        const changes = snap.docChanges()
        if (sawSnapshot && changes.length === 0) return
        sawSnapshot = true
        setRows(snapshotToRows(snap))
        setLoading(false)
      },
      (e) => {
        setError(e.message || "Firestore listener error")
        setLoading(false)
      },
    )

    return () => unsub()
  }, [db])

  const effectiveRows = useMemo((): { id: string; doc: CompanyDocument }[] => (db ? rows : []), [db, rows])
  const effectiveLoading = db ? loading : false
  const effectiveError = db ? error : null

  const byId = useMemo(() => new Map(effectiveRows.map((r) => [r.id, r.doc])), [effectiveRows])

  return { rows: effectiveRows, byId, loading: effectiveLoading, error: effectiveError }
}
