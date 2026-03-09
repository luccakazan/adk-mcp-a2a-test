import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_VALUE,
  AUTH_ROUTES,
  PROTECTED_ROUTES,
} from "./lib/auth-config"

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isAuthenticated =
    request.cookies.get(AUTH_COOKIE_NAME)?.value === AUTH_COOKIE_VALUE

  // Check if accessing protected route without auth
  const isProtectedRoute = PROTECTED_ROUTES.some((route) => pathname.startsWith(route))
  if (isProtectedRoute && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url)
    return NextResponse.redirect(loginUrl)
  }

  // Check if accessing auth route while already authenticated
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route)
  if (isAuthRoute && isAuthenticated) {
    const chatUrl = new URL("/chat", request.url)
    return NextResponse.redirect(chatUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/chat/:path*", "/login"],
}
