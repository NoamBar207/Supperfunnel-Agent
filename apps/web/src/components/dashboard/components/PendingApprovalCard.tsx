import type { CompanyDocument } from "@superfunnel/shared"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function PendingApprovalCard(props: { pending: NonNullable<CompanyDocument["pendingApproval"]> }) {
  const { pending } = props

  return (
    <Card className="border-amber-500/40 bg-amber-500/5">
      <CardHeader>
        <CardTitle className="text-base">Pending approval</CardTitle>
        <CardDescription>
          Proposal v{pending.proposalVersion} — mirrored here when your backend writes it.
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
