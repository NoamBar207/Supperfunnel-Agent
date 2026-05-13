import type { PendingApprovalPayload } from "@superfunnel/shared"
import type { ChatPublicState } from "@/lib/superfunnelChat"

export type HitlProposal = PendingApprovalPayload & { companyId?: string }

export type ChatLine = { id: string; role: "user" | "assistant"; content: string }

export const THREAD_STORAGE_KEY = "superfunnel-thread-id"

export function readThreadId(): string {
  try {
    let id = sessionStorage.getItem(THREAD_STORAGE_KEY)
    if (!id) {
      id = crypto.randomUUID()
      sessionStorage.setItem(THREAD_STORAGE_KEY, id)
    }
    return id
  } catch {
    return crypto.randomUUID()
  }
}

export function publicLastMessageText(state: ChatPublicState | undefined): string {
  if (!state?.lastMessage) return ""
  const lm = state.lastMessage
  return typeof lm === "string" ? lm : JSON.stringify(lm)
}
