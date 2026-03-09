/**
 * Host Agent Client for A2A (Agent-to-Agent) Communication
 *
 * Environment Variables:
 * - NEXT_PUBLIC_HOST_AGENT_URL: Base URL for the Host Agent (default: http://localhost:8001/)
 * - NEXT_PUBLIC_HOST_AGENT_API_KEY: Optional API key for authentication
 *
 * Routes:
 * - POST requests go to BASE_URL (root). To change, modify DEFAULT_PATH constant.
 * - SSE streaming connects to ${BASE_URL}stream?taskId=${taskId}
 * - Polling fallback uses ${BASE_URL}tasks/${taskId}/events
 */

// Configuration constants - modify these to change routes
const DEFAULT_PATH = "" // Change to "/a2a" if backend requires specific path
const STREAM_PATH = "stream"
const TASKS_PATH = "tasks"
const POLL_INTERVAL_MS = 500
const MAX_POLL_INTERVAL_MS = 2000
const DEFAULT_REQUEST_TIMEOUT_MS = 30000
const CHAT_PROXY_PATH = "/api/chat"

const parseJsonSafe = async <T>(response: Response): Promise<T | null> => {
  try {
    return (await response.json()) as T
  } catch {
    return null
  }
}

const normalizeOutboundPayload = (body: unknown): unknown => {
  if (!body || typeof body !== "object") return body

  const payload = body as Record<string, unknown>
  const content = payload.content
  if (payload.type !== "message" || typeof content !== "string") {
    return body
  }

  const message: Record<string, unknown> = {
    role: "user",
    parts: [{ text: content }],
  }

  if (typeof payload.contextId === "string" && payload.contextId.length > 0) {
    message.contextId = payload.contextId
  }
  if (typeof payload.taskId === "string" && payload.taskId.length > 0) {
    message.taskId = payload.taskId
  }

  return {
    ...payload,
    message,
  }
}

const normalizeResponse = (response: A2AResponse): A2AResponse => {
  const normalized = { ...response }
  const record = response as Record<string, unknown>
  const result =
    (record.result && typeof record.result === "object"
      ? record.result
      : null) as Record<string, unknown> | null

  if (!normalized.taskId) {
    const taskId = record.task_id ?? result?.taskId
    if (typeof taskId === "string") {
      normalized.taskId = taskId
    }
  }

  if (!record.contextId && typeof result?.contextId === "string") {
    record.contextId = result.contextId
  }

  if (!normalized.message && typeof result?.message === "string") {
    normalized.message = result.message
  }

  if (!normalized.content && typeof record.text === "string") {
    normalized.content = record.text
  }

  if (!normalized.content && !normalized.message) {
    if (result) {
      const resultContent = result.content
      if (typeof resultContent === "string") {
        normalized.content = resultContent
      } else if (Array.isArray(result.parts)) {
        const textParts = (result.parts as Array<Record<string, unknown>>)
          .map((part) => (typeof part.text === "string" ? part.text : ""))
          .filter((text) => text.length > 0)
        if (textParts.length > 0) {
          normalized.content = textParts.join("\n")
        }
      }
    }
  }

  return normalized
}

const normalizeEvent = (raw: unknown): A2AEvent | null => {
  if (!raw || typeof raw !== "object") return null

  const candidate = raw as {
    type?: unknown
    data?: unknown
    timestamp?: unknown
  }

  if (typeof candidate.type !== "string") return null

  return {
    type: candidate.type,
    data: candidate.data,
    timestamp:
      typeof candidate.timestamp === "string" ? candidate.timestamp : undefined,
  }
}

// Get base URL from environment or use default
const getBaseUrl = (): string => {
  if (typeof window !== "undefined") {
    return process.env.NEXT_PUBLIC_HOST_AGENT_URL ?? "http://localhost:8001/"
  }
  return process.env.NEXT_PUBLIC_HOST_AGENT_URL ?? "http://localhost:8001/"
}

// Get API key from environment
const getApiKey = (): string | undefined => {
  if (typeof window !== "undefined") {
    return process.env.NEXT_PUBLIC_HOST_AGENT_API_KEY
  }
  return process.env.NEXT_PUBLIC_HOST_AGENT_API_KEY
}

// Ensure URL ends with slash
const normalizeBaseUrl = (url: string): string => {
  return url.endsWith("/") ? url : `${url}/`
}

export interface SendA2ARequestOptions {
  path?: string
  timeoutMs?: number
}

export interface A2AResponse {
  taskId?: string
  message?: string
  content?: string
  audioUrl?: string
  status?: string
  events?: A2AEvent[]
  [key: string]: unknown
}

export interface A2AEvent {
  type: string
  data: unknown
  timestamp?: string
}

export interface StreamSubscription {
  close: () => void
}

/**
 * Send a JSON POST request to the Host Agent
 * @param body - Request payload (will be JSON stringified)
 * @param opts - Optional path override and timeout
 * @returns Promise resolving to the JSON response
 */
export async function sendA2ARequest(
  body: unknown,
  opts?: SendA2ARequestOptions
): Promise<A2AResponse> {
  const isBrowser = typeof window !== "undefined"
  const BASE = normalizeBaseUrl(getBaseUrl())
  const path = opts?.path ?? DEFAULT_PATH
  const url = isBrowser ? CHAT_PROXY_PATH : `${BASE}${path}`
  const apiKey = getApiKey()

  const headers: HeadersInit = {
    "Content-Type": "application/json",
  }

  if (apiKey && !isBrowser) {
    headers["Authorization"] = `Bearer ${apiKey}`
  }

  const controller = new AbortController()
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  if (opts?.timeoutMs) {
    timeoutId = setTimeout(() => controller.abort(), opts.timeoutMs)
  } else {
    timeoutId = setTimeout(() => controller.abort(), DEFAULT_REQUEST_TIMEOUT_MS)
  }

  try {
    const normalizedBody = normalizeOutboundPayload(body)
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(normalizedBody),
      signal: controller.signal,
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      throw new Error(`HTTP ${response.status}: ${errorText}`)
    }

    const data = await parseJsonSafe<A2AResponse>(response)
    if (!data) {
      throw new Error("Host Agent returned a non-JSON response")
    }

    return normalizeResponse(data)
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId)
    }
  }
}

/**
 * Subscribe to agent stream events via SSE with polling fallback
 * @param taskId - Task ID to subscribe to
 * @param onEvent - Callback function for each event received
 * @returns Subscription object with close() method
 */
export function subscribeToAgentStream(
  taskId: string,
  onEvent: (data: A2AEvent) => void
): StreamSubscription {
  const isBrowser = typeof window !== "undefined"
  const BASE = normalizeBaseUrl(getBaseUrl())
  const apiKey = getApiKey()

  let closed = false
  let eventSource: EventSource | null = null
  let pollTimeoutId: ReturnType<typeof setTimeout> | null = null
  let currentPollInterval = POLL_INTERVAL_MS

  const close = () => {
    closed = true
    if (eventSource) {
      eventSource.close()
      eventSource = null
    }
    if (pollTimeoutId) {
      clearTimeout(pollTimeoutId)
      pollTimeoutId = null
    }
  }

  // Try SSE first
  const trySSE = (): boolean => {
    if (typeof EventSource === "undefined") {
      return false
    }

    try {
      const sseUrl = `${BASE}${STREAM_PATH}?taskId=${encodeURIComponent(taskId)}`
      eventSource = new EventSource(sseUrl)

      eventSource.onmessage = (event) => {
        if (closed) return
        try {
          const parsed = JSON.parse(event.data) as unknown
          const normalized = normalizeEvent(parsed)
          if (normalized) {
            onEvent(normalized)
          }
        } catch (e) {
          console.error("[A2A] Failed to parse SSE event:", e)
        }
      }

      eventSource.onerror = () => {
        if (closed) return
        // SSE failed, fallback to polling
        if (eventSource) {
          eventSource.close()
          eventSource = null
        }
        startPolling()
      }

      return true
    } catch {
      return false
    }
  }

  // Polling fallback with exponential backoff on failures
  const startPolling = () => {
    if (closed || pollTimeoutId) return

    const poll = async (): Promise<void> => {
      if (closed) return

      try {
        const pollUrl = isBrowser
          ? `${CHAT_PROXY_PATH}?taskId=${encodeURIComponent(taskId)}`
          : `${BASE}${TASKS_PATH}/${encodeURIComponent(taskId)}/events`
        const headers: HeadersInit = {}
        if (apiKey && !isBrowser) {
          headers["Authorization"] = `Bearer ${apiKey}`
        }

        const response = await fetch(pollUrl, { headers })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await parseJsonSafe<{ events?: unknown[] } | unknown>(response)

        // Reset interval on success
        currentPollInterval = POLL_INTERVAL_MS

        // Handle events array or single event
        if (data && typeof data === "object" && Array.isArray((data as { events?: unknown[] }).events)) {
          for (const event of (data as { events: unknown[] }).events) {
            const normalized = normalizeEvent(event)
            if (!closed && normalized) onEvent(normalized)
          }
        } else if (data) {
          const normalized = normalizeEvent(data)
          if (normalized) onEvent(normalized)
        }
      } catch (e) {
        console.error("[A2A] Polling error:", e)
        // Exponential backoff on failure
        currentPollInterval = Math.min(currentPollInterval * 2, MAX_POLL_INTERVAL_MS)
      } finally {
        if (!closed) {
          pollTimeoutId = setTimeout(() => {
            void poll()
          }, currentPollInterval)
        }
      }
    }

    // Initial poll
    void poll()
  }

  if (isBrowser) {
    // Browser mode uses same-origin polling through /api/chat to avoid CORS.
    startPolling()
    return { close }
  }

  // Start with SSE, fallback to polling
  if (!trySSE()) {
    startPolling()
  }

  return { close }
}

/**
 * Send a message to the agent (convenience wrapper)
 * @param content - Message content
 * @param meta - Optional metadata
 * @returns Promise resolving to the response
 */
export async function sendMessage(
  content: string,
  meta?: Record<string, unknown>
): Promise<A2AResponse> {
  return sendA2ARequest({
    type: "message",
    content,
    ...meta,
  })
}

/**
 * Send a message with image to the agent
 * @param content - Message content
 * @param imageData - Base64 encoded image data
 * @returns Promise resolving to the response
 */
export async function sendMessageWithImage(
  content: string,
  imageData: string
): Promise<A2AResponse> {
  return sendA2ARequest({
    type: "message",
    content,
    imageData,
  })
}
