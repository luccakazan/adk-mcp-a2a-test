import { cookies } from "next/headers"
import { AUTH_COOKIE_NAME } from "@/lib/auth-config"

export async function POST() {
  const cookieStore = await cookies()
  cookieStore.delete(AUTH_COOKIE_NAME)

  return new Response(
    JSON.stringify({ success: true }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  )
}
