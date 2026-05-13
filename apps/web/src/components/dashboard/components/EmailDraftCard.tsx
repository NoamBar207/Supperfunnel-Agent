import type { EmailDraft } from "@superfunnel/shared"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function EmailDraftCard(props: { emailDraft: EmailDraft | null }) {
  const { emailDraft } = props

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Email draft</CardTitle>
        <CardDescription>
          {emailDraft ? "Committed draft from Firestore." : "No email saved yet."}
        </CardDescription>
      </CardHeader>
      <div className="text-muted-foreground space-y-3 px-6 pb-6 text-sm">
        {emailDraft ? (
          <>
            <p className="text-foreground font-medium">Subject: {emailDraft.subject}</p>
            <pre className="bg-muted text-foreground max-h-48 overflow-auto rounded-md p-3 whitespace-pre-wrap font-sans text-xs">
              {emailDraft.body}
            </pre>
            <p>
              <span className="text-foreground font-medium">Suggested send: </span>
              {emailDraft.suggestedTrigger}
            </p>
            {emailDraft.triggerRationale ? (
              <p className="text-xs">{emailDraft.triggerRationale}</p>
            ) : null}
          </>
        ) : (
          <p>—</p>
        )}
      </div>
    </Card>
  )
}
