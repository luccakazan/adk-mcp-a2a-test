import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_VALUE,
} from "@/lib/auth-config"

export default async function Home() {
  const cookieStore = await cookies()
  const isAuthenticated =
    cookieStore.get(AUTH_COOKIE_NAME)?.value === AUTH_COOKIE_VALUE

  redirect(isAuthenticated ? "/chat" : "/login")
}
