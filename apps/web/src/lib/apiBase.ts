/**
 * Base URL for browser → Express API.
 * Dev default: Vite proxies `/api` to the server; leave unset for relative URLs.
 */
export function getApiBase(): string {
  const raw = import.meta.env.VITE_API_BASE_URL as string | undefined
  return (raw ?? "").replace(/\/$/, "")
}

export function apiUrl(path: string): string {
  const base = getApiBase()
  const p = path.startsWith("/") ? path : `/${path}`
  return base ? `${base}${p}` : p
}
