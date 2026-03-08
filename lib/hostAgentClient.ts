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
  const BASE = normalizeBaseUrl(getBaseUrl())
  const path = opts?.path ?? DEFAULT_PATH
  const url = `${BASE}${path}`
  const apiKey = getApiKey()

  const headers: HeadersInit = {
    "Content-Type": "application/json",
  }

  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`
  }

  const controller = new AbortController()
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  if (opts?.timeoutMs) {
    timeoutId = setTimeout(() => controller.abort(), opts.timeoutMs)
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      throw new Error(`HTTP ${response.status}: ${errorText}`)
    }

    return await response.json()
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
  const BASE = normalizeBaseUrl(getBaseUrl())
  const apiKey = getApiKey()

  let closed = false
  let eventSource: EventSource | null = null
  let pollIntervalId: ReturnType<typeof setInterval> | null = null
  let currentPollInterval = POLL_INTERVAL_MS

  const close = () => {
    closed = true
    if (eventSource) {
      eventSource.close()
      eventSource = null
    }
    if (pollIntervalId) {
      clearInterval(pollIntervalId)
      pollIntervalId = null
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
          const data = JSON.parse(event.data) as A2AEvent
          onEvent(data)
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
    if (closed || pollIntervalId) return

    const poll = async () => {
      if (closed) return

      try {
        const pollUrl = `${BASE}${TASKS_PATH}/${encodeURIComponent(taskId)}/events`
        const headers: HeadersInit = {}
        if (apiKey) {
          headers["Authorization"] = `Bearer ${apiKey}`
        }

        const response = await fetch(pollUrl, { headers })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()

        // Reset interval on success
        currentPollInterval = POLL_INTERVAL_MS

        // Handle events array or single event
        if (Array.isArray(data.events)) {
          for (const event of data.events) {
            if (!closed) onEvent(event)
          }
        } else if (data) {
          onEvent(data as A2AEvent)
        }
      } catch (e) {
        console.error("[A2A] Polling error:", e)
        // Exponential backoff on failure
        currentPollInterval = Math.min(currentPollInterval * 2, MAX_POLL_INTERVAL_MS)
      }
    }

    // Initial poll
    poll()

    // Set up interval
    pollIntervalId = setInterval(() => {
      if (!closed) poll()
    }, currentPollInterval)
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
