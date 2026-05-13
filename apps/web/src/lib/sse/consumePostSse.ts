export type SseEventCallback = (eventName: string, data: unknown) => void

function parseBlock(block: string): { event: string; data: string } | null {
  let eventName = "message"
  const dataParts: string[] = []
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim()
    } else if (line.startsWith("data:")) {
      dataParts.push(line.slice(5).trimStart())
    }
  }
  if (dataParts.length === 0) return null
  return { event: eventName, data: dataParts.join("\n") }
}

/**
 * Reads an SSE response from a POST `fetch` (EventSource only supports GET).
 */
export async function consumePostSse(
  url: string,
  body: unknown,
  options: { signal?: AbortSignal },
  onEvent: SseEventCallback,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(body),
      signal: options.signal,
    })
  } catch (e) {
    const name = e instanceof Error ? e.name : ""
    if (name === "AbortError") throw e
    throw new Error(
      `Chat request failed (${String(e)}). Is the API running on the configured base URL? Incomplete chunked responses often mean the server closed the socket mid-stream (crash, tsx watch restart, or proxy).`,
    )
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(text || `${res.status} ${res.statusText}`)
  }

  const reader = res.body?.getReader()
  if (!reader) throw new Error("Response has no readable body")

  const decoder = new TextDecoder()
  let buffer = ""

  const dispatch = (block: string) => {
    const trimmed = block.trim()
    if (!trimmed) return
    const parsed = parseBlock(trimmed)
    if (!parsed) return
    try {
      onEvent(parsed.event, JSON.parse(parsed.data) as unknown)
    } catch {
      onEvent(parsed.event, parsed.data)
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let sep: number
      while ((sep = buffer.indexOf("\n\n")) !== -1) {
        const chunk = buffer.slice(0, sep)
        buffer = buffer.slice(sep + 2)
        dispatch(chunk)
      }
    }
  } catch (e) {
    const name = e instanceof Error ? e.name : ""
    if (name === "AbortError") throw e
    throw new Error(
      `SSE stream interrupted (${e instanceof Error ? e.message : String(e)}). The server may have stopped mid-response (process exit, uncaught exception after headers, or dev server reload).`,
    )
  }

  if (buffer.trim()) dispatch(buffer)
}
