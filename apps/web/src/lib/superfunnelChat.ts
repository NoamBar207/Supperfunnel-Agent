import type {
  CompanyProfile,
  EmailDraft,
  HitlResumePayload,
  PendingApprovalPayload,
} from "@superfunnel/shared"
import { apiUrl } from "@/lib/apiBase"
import { consumePostSse } from "@/lib/sse/consumePostSse"

export type ChatPublicState = {
  companyId?: string
  companyKey?: string
  researchNotesPreview?: string
  profile: CompanyProfile | null
  profilePending: CompanyProfile | null
  emailDraft: EmailDraft | null
  hitl?: unknown
  routing?: unknown
  errors: string[]
  lastMessage?: unknown
}

export type SuperfunnelSseCallbacks = {
  onGraph?: (payload: unknown) => void
  onToken?: (payload: { node?: string; chunk: string }) => void
  onInterrupt?: (payload: InterruptSsePayload) => void
  onCompleted?: (payload: CompletedSsePayload) => void
  onError?: (payload: { message: string }) => void
}

export type InterruptEntry = {
  interruptId?: string
  payload?: PendingApprovalPayload & { companyId?: string }
}

export type InterruptSsePayload = {
  threadId?: string
  interrupts?: InterruptEntry[]
  state?: ChatPublicState
}

export type CompletedSsePayload = {
  threadId?: string
  phase?: "completed" | "interrupted"
  state?: ChatPublicState
}

export async function streamSuperfunnelChat(
  params: {
    threadId: string
    message: string
    companyId?: string
    signal?: AbortSignal
  },
  callbacks: SuperfunnelSseCallbacks,
): Promise<void> {
  await consumePostSse(
    apiUrl("/api/chat"),
    {
      threadId: params.threadId,
      message: params.message,
      ...(params.companyId ? { companyId: params.companyId } : {}),
    },
    { signal: params.signal },
    (event, data) => dispatchSse(event, data, callbacks),
  )
}

export async function streamSuperfunnelResume(
  params: {
    threadId: string
    resume: HitlResumePayload
    signal?: AbortSignal
  },
  callbacks: SuperfunnelSseCallbacks,
): Promise<void> {
  await consumePostSse(
    apiUrl("/api/chat/resume"),
    {
      threadId: params.threadId,
      decision: params.resume.decision,
      ...(params.resume.feedback ? { feedback: params.resume.feedback } : {}),
    },
    { signal: params.signal },
    (event, data) => dispatchSse(event, data, callbacks),
  )
}

function dispatchSse(event: string, data: unknown, callbacks: SuperfunnelSseCallbacks) {
  switch (event) {
    case "graph":
      callbacks.onGraph?.(data)
      break
    case "token":
      if (data && typeof data === "object" && "chunk" in data) {
        const d = data as { node?: string; chunk: unknown }
        callbacks.onToken?.({
          node: d.node,
          chunk: typeof d.chunk === "string" ? d.chunk : String(d.chunk),
        })
      }
      break
    case "interrupt":
      callbacks.onInterrupt?.(data as InterruptSsePayload)
      break
    case "completed":
      callbacks.onCompleted?.(data as CompletedSsePayload)
      break
    case "error":
      if (data && typeof data === "object" && "message" in data) {
        callbacks.onError?.({ message: String((data as { message: unknown }).message) })
      } else {
        callbacks.onError?.({ message: String(data) })
      }
      break
    default:
      break
  }
}
