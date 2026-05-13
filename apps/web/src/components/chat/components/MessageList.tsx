import type { ChatLine } from "@/components/chat/chatTypes"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

export function MessageList(props: { lines: ChatLine[]; streaming: string }) {
  const { lines, streaming } = props

  return (
    <ScrollArea className="h-full min-h-[10rem] rounded-lg border">
      <div className="flex flex-col gap-3 p-3">
        {lines.length === 0 && !streaming ? (
          <p className="text-muted-foreground text-center text-sm">
            Ask to research a company, e.g. “Start researching stripe.com”.
          </p>
        ) : null}
        {lines.map((m) => (
          <div
            key={m.id}
            className={cn(
              "max-w-[95%] rounded-lg px-3 py-2 text-sm break-words whitespace-pre-wrap",
              m.role === "user" ? "bg-primary text-primary-foreground ml-auto" : "bg-muted mr-auto",
            )}
          >
            {m.content}
          </div>
        ))}
        {streaming ? (
          <div className="bg-muted mr-auto max-w-[95%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap opacity-90">
            {streaming}
            <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-current align-middle opacity-60" />
          </div>
        ) : null}
      </div>
    </ScrollArea>
  )
}
