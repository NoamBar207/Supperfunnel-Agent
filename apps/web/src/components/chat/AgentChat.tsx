import { ChatInput } from "@/components/chat/components/ChatInput"
import { ChatThreadBar } from "@/components/chat/components/ChatThreadBar"
import { CompanyIdSeedField } from "@/components/chat/components/CompanyIdSeedField"
import { HitlApprovalPanel } from "@/components/chat/components/HitlApprovalPanel"
import { MessageList } from "@/components/chat/components/MessageList"
import { useAgentChatSession } from "@/hooks/useAgentChatSession"

export type { HitlProposal } from "@/components/chat/chatTypes"

export function AgentChatPanel(props: { apiConnected: boolean }) {
  const { apiConnected } = props
  const {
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
  } = useAgentChatSession()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
      <ChatThreadBar
        className="shrink-0"
        threadId={threadId}
        apiConnected={apiConnected}
        onNewConversation={newConversation}
      />
      <CompanyIdSeedField
        className="shrink-0"
        value={companyIdInput}
        onChange={setCompanyIdInput}
        disabled={busy}
      />

      <HitlApprovalPanel
        className="shrink-0"
        proposal={hitl}
        busy={busy}
        onApprove={() => void sendResume({ decision: "approve" })}
        onReject={(feedback) =>
          void sendResume({
            decision: "reject",
            ...(feedback ? { feedback } : {}),
          })
        }
      />

      <div className="min-h-0 flex-1 overflow-hidden">
        <MessageList lines={lines} streaming={streaming} />
      </div>

      {error ? (
        <p className="text-destructive bg-destructive/10 shrink-0 rounded-md px-2 py-1.5 text-xs">{error}</p>
      ) : null}

      <ChatInput
        className="shrink-0"
        draft={draft}
        onDraftChange={setDraft}
        onSend={() => void sendUserMessage()}
        busy={busy}
      />
    </div>
  )
}
