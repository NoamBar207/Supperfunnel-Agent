import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export function CompanyIdSeedField(props: {
  value: string
  onChange: (value: string) => void
  disabled: boolean
  className?: string
}) {
  const { value, onChange, disabled, className } = props

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label className="text-muted-foreground text-xs font-medium" htmlFor="company-id">
        Firestore company id (optional seed)
      </label>
      <Input
        id="company-id"
        placeholder="e.g. acme-com"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="h-8 text-sm"
      />
    </div>
  )
}
