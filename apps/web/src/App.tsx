import { useEffect, useMemo, useState } from "react"
import { AgentChatPanel } from "@/components/chat/AgentChat"
import { CompanyDetail } from "@/components/dashboard/CompanyDetail"
import { CompanyList } from "@/components/dashboard/CompanyList"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useCompaniesListener } from "@/hooks/useCompaniesListener"
import { getFirebase } from "@/lib/firebase"

export default function App() {
  const [apiConnected, setApiConnected] = useState(false)
  /** Stable per mount — avoids effect churn if `getFirebase` identity ever moved (singleton `db` inside). */
  const clients = useMemo(() => getFirebase(), [])
  const db = clients?.db ?? null
  const fbConfigured = clients !== null

  const { rows, byId, loading, error } = useCompaniesListener(db)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled) setApiConnected(Boolean(j.ok))
      })
      .catch(() => {
        if (!cancelled) setApiConnected(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const selectedDoc = selectedId ? byId.get(selectedId) ?? null : null

  return (
    <div className="bg-background flex h-svh flex-col overflow-hidden">
      <header className="border-border bg-card/60 supports-[backdrop-filter]:bg-card/40 z-10 shrink-0 border-b backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">SuperFunnel</h1>
            <p className="text-muted-foreground text-xs">Dashboard + agent chat (SSE + HITL)</p>
          </div>
          <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <span>
              API:{" "}
              <strong className={apiConnected ? "text-foreground" : "text-destructive"}>
                {apiConnected ? "live" : "offline"}
              </strong>
            </span>
            <span>
              Firebase:{" "}
              <strong className={fbConfigured ? "text-foreground" : "text-amber-600"}>
                {fbConfigured ? "listening on companies/*" : "set VITE_FIREBASE_*"}
              </strong>
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col gap-4 overflow-hidden p-4 lg:flex-row lg:gap-0">
        {/* Dashboard column */}
        <section className="border-border flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden lg:w-[38%] lg:max-w-[38%] lg:flex-none lg:shrink-0 lg:border-r lg:pr-4">
          <Card className="flex min-h-0 flex-1 flex-col shadow-none">
            <CardHeader className="shrink-0 pb-2">
              <CardTitle className="text-base">Companies</CardTitle>
              <CardDescription className="text-xs">
                Live Firestore listener on <code className="bg-muted rounded px-1">companies</code>. Deploy rules that
                allow read for your demo project.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden px-2 pb-4 pt-0">
              <CompanyList
                rows={rows}
                selectedId={selectedId}
                onSelect={setSelectedId}
                loading={loading}
                error={error}
                firebaseConfigured={fbConfigured}
              />
            </CardContent>
          </Card>

          <Card className="flex min-h-0 flex-1 flex-col shadow-none">
            <CardHeader className="shrink-0 pb-2">
              <CardTitle className="text-base">Detail</CardTitle>
              <CardDescription className="text-xs">Profile + email draft from Firestore.</CardDescription>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden px-2 pb-4 pt-0">
              <CompanyDetail doc={selectedDoc} companyId={selectedId} />
            </CardContent>
          </Card>
        </section>

        <Separator className="shrink-0 lg:hidden" />

        {/* Chat column */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:pl-4">
          <Card className="flex min-h-0 flex-1 flex-col shadow-none">
            <CardHeader className="shrink-0 pb-2">
              <CardTitle className="text-base">Agent chat</CardTitle>
              <CardDescription className="text-xs">
                Streams <code className="bg-muted rounded px-1">POST /api/chat</code> SSE; resume via{" "}
                <code className="bg-muted rounded px-1">POST /api/chat/resume</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-4 pt-0">
              <AgentChatPanel apiConnected={apiConnected} />
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}
