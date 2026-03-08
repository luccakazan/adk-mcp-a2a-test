import { cookies } from "next/headers"

const COOKIE_NAME = "agent-auth"

export async function POST() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_NAME)

  return new Response(
    JSON.stringify({ success: true }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  )
}
