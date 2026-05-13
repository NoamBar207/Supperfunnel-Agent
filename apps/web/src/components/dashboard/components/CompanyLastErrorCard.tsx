import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function CompanyLastErrorCard(props: { message: string }) {
  const { message } = props

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="text-destructive text-base">Last error</CardTitle>
        <CardDescription>{message}</CardDescription>
      </CardHeader>
    </Card>
  )
}
