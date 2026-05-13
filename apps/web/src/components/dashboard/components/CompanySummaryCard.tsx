import type { CompanyDocument } from "@superfunnel/shared"
import { Badge } from "@/components/ui/badge"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function CompanySummaryCard(props: { doc: CompanyDocument }) {
  const { doc } = props

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-lg">{doc.name}</CardTitle>
        <CardDescription className="flex flex-wrap gap-2">
          {doc.domain ? <span>{doc.domain}</span> : null}
          <Badge variant="outline">{doc.status}</Badge>
          <span className="text-muted-foreground">updated {new Date(doc.updatedAtMs).toLocaleString()}</span>
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
