import type { CompanyProfile } from "@superfunnel/shared"
import { Badge } from "@/components/ui/badge"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function CompanyProfileCard(props: { profile: CompanyProfile | null }) {
  const { profile } = props

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Profile</CardTitle>
        <CardDescription>
          {profile ? "Committed profile from Firestore." : "No profile saved yet."}
        </CardDescription>
      </CardHeader>
      <div className="text-muted-foreground space-y-3 px-6 pb-6 text-sm">
        {profile ? (
          <>
            <p className="text-foreground">{profile.summary}</p>
            {profile.technologies?.length ? (
              <div className="flex flex-wrap gap-1">
                {profile.technologies.map((t) => (
                  <Badge key={t} variant="secondary">
                    {t}
                  </Badge>
                ))}
              </div>
            ) : null}
            {profile.keyPeople?.length ? (
              <ul className="list-inside list-disc space-y-1">
                {profile.keyPeople.map((p) => (
                  <li key={p.name}>
                    <span className="text-foreground">{p.name}</span>
                    {p.title ? ` — ${p.title}` : ""}
                  </li>
                ))}
              </ul>
            ) : null}
            {profile.recentNews?.length ? (
              <ul className="space-y-2">
                {profile.recentNews.map((n) => (
                  <li key={n.headline}>
                    <span className="text-foreground font-medium">{n.headline}</span>
                    {n.url ? (
                      <>
                        {" "}
                        <a className="text-primary underline" href={n.url} target="_blank" rel="noreferrer">
                          link
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <p>—</p>
        )}
      </div>
    </Card>
  )
}
