// ─── Client fetch helper ────────────────────────────────────────────────────
// One place that checks `res.ok`, parses JSON safely (Vercel's 413/504 pages
// are HTML, not JSON) and turns failures into a thrown ApiError with a
// user-facing Hebrew message.

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly data?: unknown) {
    super(message)
    this.name = "ApiError"
  }
}

const STATUS_MESSAGES: Record<number, string> = {
  401: "נדרשת התחברות מחדש",
  413: "הקובץ גדול מדי",
  429: "יותר מדי בקשות — נסה שוב בעוד רגע",
  503: "השירות עמוס כרגע — נסה שוב בעוד רגע",
  504: "הבקשה לקחה יותר מדי זמן — נסה שוב",
}

/** fetch + ok check + safe JSON. Throws ApiError on HTTP errors and on
 *  network failure (status 0). Returns parsed JSON (or null for empty bodies). */
export async function apiFetch<T = unknown>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(input, init)
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e
    throw new ApiError("אין חיבור לרשת — נסה שוב", 0)
  }
  const text = await res.text()
  let data: unknown = null
  if (text) {
    try { data = JSON.parse(text) } catch { data = null }
  }
  if (!res.ok) {
    const serverMsg = data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
      ? (data as { error: string }).error
      : null
    throw new ApiError(serverMsg ?? STATUS_MESSAGES[res.status] ?? "שגיאה — נסה שוב", res.status, data)
  }
  return data as T
}

/** JSON body shorthand. */
export function apiJson<T = unknown>(url: string, method: string, body?: unknown, init?: RequestInit): Promise<T> {
  return apiFetch<T>(url, {
    ...init,
    method,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** Human message for any caught error. */
export function errorMessage(e: unknown): string {
  return e instanceof Error && e.message ? e.message : "שגיאה — נסה שוב"
}
