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

const HOST_AGENT_URL = process.env.HOST_AGENT_URL ?? process.env.NEXT_PUBLIC_HOST_AGENT_URL ?? "http://localhost:8001/"
const HOST_AGENT_API_KEY = process.env.HOST_AGENT_API_KEY ?? process.env.NEXT_PUBLIC_HOST_AGENT_API_KEY

// Ensure URL ends with slash
const normalizeUrl = (url: string): string => (url.endsWith("/") ? url : `${url}/`)

export async function POST(req: Request) {
  try {
    const body = await req.json()

    // Build headers for the A2A request
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    }

    if (HOST_AGENT_API_KEY) {
      headers["Authorization"] = `Bearer ${HOST_AGENT_API_KEY}`
    }

    // Forward to A2A Host Agent
    const agentUrl = normalizeUrl(HOST_AGENT_URL)
    const response = await fetch(agentUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      return new Response(
        JSON.stringify({
          error: `Host Agent error: ${response.status} - ${errorText}`,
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
        error: error instanceof Error ? error.message : "An unexpected error occurred",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    )
  }
}
