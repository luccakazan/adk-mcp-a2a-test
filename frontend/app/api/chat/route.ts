/**
 * POST /api/chat
 *
 * This route handler proxies requests to the A2A Host Agent.
 * It receives messages from the frontend and forwards them to the configured agent.
 *
 * Environment Variables:
 * - HOST_AGENT_URL: Base URL for the Host Agent (default: http://localhost:8001/)
 * - HOST_AGENT_API_KEY: Optional API key for authentication
 *
 * Note: This is a server-side proxy for cases where the client cannot directly
 * connect to the Host Agent (e.g., CORS restrictions, API key protection).
 * The frontend can also communicate directly via lib/hostAgentClient.ts
 */
import { getHostAgentApiKey, getHostAgentBaseUrl } from "@/lib/agent-config"

const METADATA_IDENTITY_TOKEN_URL =
  "http://metadata/computeMetadata/v1/instance/service-accounts/default/identity"

function isCloudRunRuntime(): boolean {
  return typeof process.env.K_SERVICE === "string" && process.env.K_SERVICE.length > 0
}

async function getCloudRunIdentityToken(audience: string): Promise<string | null> {
  if (!isCloudRunRuntime() || !audience) {
    return null
  }

  const metadataUrl = `${METADATA_IDENTITY_TOKEN_URL}?audience=${encodeURIComponent(audience)}`
  try {
    const response = await fetch(metadataUrl, {
      headers: {
        "Metadata-Flavor": "Google",
      },
      cache: "no-store",
    })

    if (!response.ok) {
      return null
    }

    const token = await response.text()
    return token.trim().length > 0 ? token.trim() : null
  } catch {
    return null
  }
}

async function buildHostAgentHeaders(
  hostAgentUrl: string,
  hostAgentApiKey?: string
): Promise<HeadersInit> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  }

  if (hostAgentApiKey) {
    headers["Authorization"] = `Bearer ${hostAgentApiKey}`
    return headers
  }

  const identityToken = await getCloudRunIdentityToken(hostAgentUrl)
  if (identityToken) {
    headers["Authorization"] = `Bearer ${identityToken}`
  }

  return headers
}

function buildSendMessageRpc(body: Record<string, unknown>): Record<string, unknown> {
  const message =
    (body.message && typeof body.message === "object" ? body.message : null) as
      | Record<string, unknown>
      | null

  const content = typeof body.content === "string" ? body.content : ""
  const payloadMessage: Record<string, unknown> = message ?? {
    role: "user",
    parts: [{ text: content }],
    messageId: crypto.randomUUID().replace(/-/g, ""),
  }

  if (!payloadMessage.messageId) {
    payloadMessage.messageId = crypto.randomUUID().replace(/-/g, "")
  }

  return {
    id: crypto.randomUUID(),
    jsonrpc: "2.0",
    method: "message/send",
    params: {
      message: payloadMessage,
    },
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>
    const hostAgentUrl = getHostAgentBaseUrl()
    const hostAgentApiKey = getHostAgentApiKey()
    const headers = await buildHostAgentHeaders(hostAgentUrl, hostAgentApiKey)

    // Forward to A2A Host Agent
    const rpcBody = buildSendMessageRpc(body)

    const response = await fetch(hostAgentUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(rpcBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      return new Response(
        JSON.stringify({
          error: `Host Agent error: ${response.status} - ${errorText}`,
          code: "HOST_AGENT_ERROR",
        }),
        { status: response.status, headers: { "Content-Type": "application/json" } }
      )
    }

    // Check if response is streaming (SSE) or JSON
    const contentType = response.headers.get("content-type") || ""

    if (contentType.includes("text/event-stream")) {
      // Forward SSE stream directly
      return new Response(response.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      })
    }

    // Return JSON response
    const data = await response.json()
    return new Response(JSON.stringify(data), {
      headers: { "Content-Type": "application/json" },
    })
  } catch (error) {
    console.error("Chat API error:", error)

    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred",
        code: "CHAT_PROXY_ERROR",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    )
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const taskId = searchParams.get("taskId")

    if (!taskId) {
      return new Response(
        JSON.stringify({ error: "taskId is required", code: "CHAT_PROXY_ERROR" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      )
    }

    const hostAgentUrl = getHostAgentBaseUrl()
    const hostAgentApiKey = getHostAgentApiKey()
    const headers = await buildHostAgentHeaders(hostAgentUrl, hostAgentApiKey)

    const rpcBody = {
      id: crypto.randomUUID(),
      jsonrpc: "2.0",
      method: "tasks/get",
      params: { id: taskId },
    }

    const response = await fetch(hostAgentUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(rpcBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      return new Response(
        JSON.stringify({
          error: `Host Agent error: ${response.status} - ${errorText}`,
          code: "HOST_AGENT_ERROR",
        }),
        { status: response.status, headers: { "Content-Type": "application/json" } }
      )
    }

    const data = (await response.json()) as Record<string, unknown>

    if (data.error && typeof data.error === "object") {
      const message =
        (data.error as Record<string, unknown>).message ?? "Task polling error"
      return new Response(
        JSON.stringify({
          events: [{ type: "error", data: { message } }],
        }),
        { headers: { "Content-Type": "application/json" } }
      )
    }

    const result =
      (data.result && typeof data.result === "object"
        ? data.result
        : null) as Record<string, unknown> | null
    const status =
      (result?.status && typeof result.status === "object"
        ? result.status
        : null) as Record<string, unknown> | null
    const state = typeof status?.state === "string" ? status.state : undefined

    const events: Array<Record<string, unknown>> = []
    if (state === "completed") {
      const artifacts = Array.isArray(result?.artifacts)
        ? (result?.artifacts as Array<Record<string, unknown>>)
        : []
      for (const artifact of artifacts) {
        const parts = Array.isArray(artifact.parts)
          ? (artifact.parts as Array<Record<string, unknown>>)
          : []
        for (const part of parts) {
          if (typeof part.text === "string" && part.text.length > 0) {
            events.push({ type: "content", data: { text: part.text } })
          }
          if (typeof part.audio_url === "string" && part.audio_url.length > 0) {
            events.push({ type: "audio", data: { url: part.audio_url } })
          }
        }
      }
      events.push({ type: "done", data: { state } })
    } else if (state === "failed") {
      events.push({
        type: "error",
        data: { message: status?.message ?? "Task failed" },
      })
    }

    return new Response(JSON.stringify({ events }), {
      headers: { "Content-Type": "application/json" },
    })
  } catch (error) {
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred",
        code: "CHAT_PROXY_ERROR",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    )
  }
}
