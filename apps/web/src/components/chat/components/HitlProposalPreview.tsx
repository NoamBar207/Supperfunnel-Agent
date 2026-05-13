import type { HitlProposal } from "@/components/chat/chatTypes"

export function HitlProposalPreview(props: { proposal: HitlProposal }) {
  const { proposal } = props

  return (
    <div className="grid gap-3 text-sm lg:grid-cols-2">
      <div className="space-y-2">
        <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Profile</p>
        <p className="leading-snug">{proposal.profile.summary}</p>
        {proposal.profile.technologies?.length ? (
          <p className="text-muted-foreground text-xs">{proposal.profile.technologies.join(" · ")}</p>
        ) : null}
      </div>
      <div className="space-y-2">
        <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Email draft</p>
        <p className="font-medium">{proposal.emailDraft.subject}</p>
        <p className="text-muted-foreground line-clamp-6 whitespace-pre-wrap">{proposal.emailDraft.body}</p>
        <p className="text-xs">
          <span className="text-foreground font-medium">Send window: </span>
          {proposal.emailDraft.suggestedTrigger}
        </p>
      </div>
    </div>
  )
}
