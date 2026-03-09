import { LoginForm } from "@/components/auth/login-form"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Restricted Login - AI Agent",
  description: "Password-protected access to the A2A assistant",
}

export default function LoginPage() {
  return <LoginForm />
}
