import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const COOKIE_NAME = "agent-auth"

// Routes that require authentication
const PROTECTED_ROUTES = ["/chat"]

// Routes that should redirect to chat if already authenticated
const AUTH_ROUTES = ["/login"]

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isAuthenticated = request.cookies.get(COOKIE_NAME)?.value === "authenticated"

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
