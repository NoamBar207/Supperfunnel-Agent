import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function ChatThreadBar(props: {
  threadId: string
  apiConnected: boolean
  onNewConversation: () => void
  className?: string
}) {
  const { threadId, apiConnected, onNewConversation, className } = props

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <span className="text-muted-foreground text-xs">
        Thread <code className="bg-muted rounded px-1">{threadId.slice(0, 8)}…</code>
      </span>
      <Button type="button" variant="outline" size="xs" className="h-7 text-xs" onClick={onNewConversation}>
        New chat
      </Button>
      {!apiConnected ? (
        <span className="text-destructive text-xs">API offline — start Express on :3001</span>
      ) : null}
    </div>
  )
}
