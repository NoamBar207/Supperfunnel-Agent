import { useState } from "react"
import type { HitlProposal } from "@/components/chat/chatTypes"
import { HitlProposalPreview } from "@/components/chat/components/HitlProposalPreview"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export function HitlApprovalPanel(props: {
  proposal: HitlProposal | null
  busy: boolean
  onApprove: () => void
  onReject: (feedback: string) => void
  className?: string
}) {
  const { proposal, busy, onApprove, onReject, className } = props
  const [feedback, setFeedback] = useState("")

  if (!proposal) return null

  return (
    <Card className={cn("border-primary/30 bg-primary/5 shrink-0", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Review required</CardTitle>
        <CardDescription>
          Approve or reject this proposal. Server persists to Firestore after Admin SDK is enabled.
          Proposal v{proposal.proposalVersion}
          {proposal.companyId ? (
            <>
              {" "}
              · <code className="text-xs">{proposal.companyId}</code>
            </>
          ) : null}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <HitlProposalPreview proposal={proposal} />
        <Textarea
          placeholder="Optional feedback when rejecting…"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          disabled={busy}
          className="min-h-[72px] resize-none text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={onApprove} disabled={busy}>
            Approve
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={() => {
              onReject(feedback.trim())
              setFeedback("")
            }}
            disabled={busy}
          >
            Reject
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
