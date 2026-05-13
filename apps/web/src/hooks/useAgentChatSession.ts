import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  publicLastMessageText,
  readThreadId,
  THREAD_STORAGE_KEY,
  type ChatLine,
  type HitlProposal,
} from "@/components/chat/chatTypes"
import type { ChatPublicState } from "@/lib/superfunnelChat"
import { streamSuperfunnelChat, streamSuperfunnelResume } from "@/lib/superfunnelChat"

export function useAgentChatSession() {
  const [threadId, setThreadId] = useState(() => readThreadId())
  const [companyIdInput, setCompanyIdInput] = useState("")
  const [lines, setLines] = useState<ChatLine[]>([])
  const [draft, setDraft] = useState("")
  const [streaming, setStreaming] = useState("")
  const streamBufRef = useRef("")
  const [busy, setBusy] = useState(false)
  const [hitl, setHitl] = useState<HitlProposal | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const companyId = useMemo(() => companyIdInput.trim() || undefined, [companyIdInput])

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const appendAssistant = useCallback((text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    setLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "assistant", content: trimmed },
    ])
  }, [])

  const resetStreamBuffer = () => {
    streamBufRef.current = ""
    setStreaming("")
  }

  const handlers = useMemo(
    () => ({
      onToken: ({ chunk }: { node?: string; chunk: string }) => {
        streamBufRef.current += chunk
        setStreaming(streamBufRef.current)
      },
      onInterrupt: (payload: { interrupts?: { payload?: HitlProposal }[] }) => {
        const first = payload.interrupts?.[0]?.payload
        if (first?.profile && first.emailDraft) {
          setHitl(first)
        }
      },
      onCompleted: (payload: { phase?: string; state?: ChatPublicState }) => {
        const fromStream = streamBufRef.current.trim()
        const fromState = publicLastMessageText(payload.state)
        const body = fromStream || fromState

        if (payload.phase === "interrupted") {
          resetStreamBuffer()
          return
        }

        resetStreamBuffer()
        if (body) appendAssistant(body)
        setHitl(null)
      },
      onError: (payload: { message: string }) => {
        setError(payload.message)
        resetStreamBuffer()
      },
    }),
    [appendAssistant],
  )

  const sendUserMessage = async () => {
    const text = draft.trim()
    if (!text || busy) return
    setDraft("")
    setError(null)
    setLines((prev) => [...prev, { id: crypto.randomUUID(), role: "user", content: text }])
    resetStreamBuffer()
    abortRef.current?.abort()
    abortRef.current = new AbortController()
    setBusy(true)
    try {
      await streamSuperfunnelChat(
        {
          threadId,
          message: text,
          companyId,
          signal: abortRef.current.signal,
        },
        handlers,
      )
    } catch (e) {
      if ((e as Error).name === "AbortError") return
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const sendResume = async (resume: { decision: "approve" | "reject"; feedback?: string }) => {
    setError(null)
    resetStreamBuffer()
    setHitl(null)
    abortRef.current?.abort()
    abortRef.current = new AbortController()
    setBusy(true)
    try {
      await streamSuperfunnelResume({ threadId, resume, signal: abortRef.current.signal }, handlers)
    } catch (e) {
      if ((e as Error).name === "AbortError") return
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const newConversation = () => {
    abortRef.current?.abort()
    const next = crypto.randomUUID()
    try {
      sessionStorage.setItem(THREAD_STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
    setThreadId(next)
    setLines([])
    setHitl(null)
    resetStreamBuffer()
    setError(null)
  }

  return {
    threadId,
    companyIdInput,
    setCompanyIdInput,
    lines,
    draft,
    setDraft,
    streaming,
    busy,
    hitl,
    error,
    newConversation,
    sendUserMessage,
    sendResume,
  }
}
