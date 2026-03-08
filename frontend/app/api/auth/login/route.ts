import { NextResponse } from "next/server"

/**
 * POST /api/auth/login
 *
 * Simple password-based authentication.
 * Sets an HTTP-only cookie on successful login.
 *
 * Environment Variables:
 * - AUTH_PASSWORD: The password required to access the app (default: "querover")
 */

const AUTH_PASSWORD = process.env.AUTH_PASSWORD ?? "querover"
const COOKIE_NAME = "agent-auth"
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7 // 7 days

export async function POST(req: Request) {
  try {
    const { password } = await req.json()

    console.log("[v0] Login attempt received")

    if (!password) {
      console.log("[v0] No password provided")
      return NextResponse.json(
        { error: "Senha obrigatória" },
        { status: 400 }
      )
    }

    if (password !== AUTH_PASSWORD) {
      console.log("[v0] Password mismatch")
      return NextResponse.json(
        { error: "Senha incorreta" },
        { status: 401 }
      )
    }

    console.log("[v0] Password correct, setting cookie")

    // Create response with success
    const response = NextResponse.json({ success: true }, { status: 200 })

    // Set auth cookie via response header
    response.cookies.set(COOKIE_NAME, "authenticated", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
    })

    console.log("[v0] Cookie set successfully")

    return response
  } catch (error) {
    console.error("[v0] Login error:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
