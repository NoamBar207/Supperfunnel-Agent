import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export function ChatInput(props: {
  draft: string
  onDraftChange: (value: string) => void
  onSend: () => void
  busy: boolean
  className?: string
}) {
  const { draft, onDraftChange, onSend, busy, className } = props

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Separator />
      <div className="flex flex-col gap-2">
        <Textarea
          placeholder="Message the agent…"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          disabled={busy}
          className="min-h-[80px] resize-none text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              onSend()
            }
          }}
        />
        <Button type="button" onClick={onSend} disabled={busy || !draft.trim()}>
          {busy ? "Running…" : "Send"}
        </Button>
      </div>
    </div>
  )
}
