import type { CompanyDocument } from "@superfunnel/shared"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export function CompanyList(props: {
  rows: { id: string; doc: CompanyDocument }[]
  selectedId: string | null
  onSelect: (id: string) => void
  loading: boolean
  error: string | null
  firebaseConfigured: boolean
}) {
  const { rows, selectedId, onSelect, loading, error, firebaseConfigured } = props

  if (!firebaseConfigured) {
    return (
      <p className="text-muted-foreground px-3 py-6 text-center text-sm">
        Add <code className="bg-muted rounded px-1">VITE_FIREBASE_*</code> to{" "}
        <code className="bg-muted rounded px-1">apps/web/.env.local</code> to enable live company listeners.
      </p>
    )
  }

  if (error) {
    return (
      <div className="text-destructive border-destructive/30 bg-destructive/5 rounded-lg border p-3 text-sm">
        {error}
      </div>
    )
  }

  if (loading && rows.length === 0) {
    return (
      <div className="flex flex-col gap-2 p-2">
        <Skeleton className="h-14 w-full rounded-lg" />
        <Skeleton className="h-14 w-full rounded-lg" />
        <Skeleton className="h-14 w-full rounded-lg" />
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground px-3 py-6 text-center text-sm">
        No companies yet. After server-side Firestore writes post-HITL approval, rows appear here in real time.
      </p>
    )
  }

  return (
    <ScrollArea className="h-full min-h-0 w-full">
      <ul className="flex flex-col gap-1 p-2">
        {rows.map(({ id, doc }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onSelect(id)}
              className={cn(
                "hover:bg-muted/80 flex w-full flex-col items-start gap-1 rounded-lg border border-transparent px-3 py-2.5 text-left text-sm transition-colors",
                selectedId === id && "bg-muted border-border",
              )}
            >
              <span className="font-medium">{doc.name}</span>
              <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                <code className="bg-muted rounded px-1 py-0.5">{id}</code>
                <Badge variant="secondary" className="text-[10px] font-normal">
                  {doc.status}
                </Badge>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </ScrollArea>
  )
}
