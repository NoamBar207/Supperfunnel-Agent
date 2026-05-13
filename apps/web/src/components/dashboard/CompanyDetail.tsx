import type { CompanyDocument } from "@superfunnel/shared"
import { CompanyLastErrorCard } from "@/components/dashboard/components/CompanyLastErrorCard"
import { CompanyProfileCard } from "@/components/dashboard/components/CompanyProfileCard"
import { CompanySummaryCard } from "@/components/dashboard/components/CompanySummaryCard"
import { EmailDraftCard } from "@/components/dashboard/components/EmailDraftCard"
import { PendingApprovalCard } from "@/components/dashboard/components/PendingApprovalCard"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"

export function CompanyDetail(props: { doc: CompanyDocument | null; companyId: string | null }) {
  const { doc, companyId } = props

  if (!companyId) {
    return (
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="text-base">Company detail</CardTitle>
          <CardDescription>Select a company from the list.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (!doc) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{companyId}</CardTitle>
          <CardDescription>Document missing or not readable.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <ScrollArea className="h-full min-h-0 w-full">
      <div className="flex flex-col gap-4 p-1 pr-4">
        <CompanySummaryCard doc={doc} />
        {doc.pendingApproval ? <PendingApprovalCard pending={doc.pendingApproval} /> : null}
        <CompanyProfileCard profile={doc.profile} />
        <EmailDraftCard emailDraft={doc.emailDraft} />
        {doc.lastError ? <CompanyLastErrorCard message={doc.lastError} /> : null}
      </div>
    </ScrollArea>
  )
}
