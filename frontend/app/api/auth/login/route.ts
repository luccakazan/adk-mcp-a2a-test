import { NextResponse } from "next/server"
import {
  AUTH_COOKIE_MAX_AGE_SECONDS,
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_VALUE,
  AUTH_PASSWORD_ENV,
  getAuthPassword,
} from "@/lib/auth-config"

/**
 * POST /api/auth/login
 *
 * Simple password-based authentication.
 * Sets an HTTP-only cookie on successful login.
 *
 * Environment Variables:
 * - AUTH_PASSWORD: The password required to access the app (default: "querover")
 */

export async function POST(req: Request) {
  try {
    const configuredPassword = getAuthPassword()
    if (!configuredPassword) {
      return NextResponse.json(
        { error: `${AUTH_PASSWORD_ENV} nao configurada` },
        { status: 500 }
      )
    }

    const { password } = await req.json()

    console.log("[v0] Login attempt received")

    if (!password) {
      console.log("[v0] No password provided")
      return NextResponse.json(
        { error: "Senha obrigatória" },
        { status: 400 }
      )
    }

    if (password !== configuredPassword) {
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
    response.cookies.set(AUTH_COOKIE_NAME, AUTH_COOKIE_VALUE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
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
