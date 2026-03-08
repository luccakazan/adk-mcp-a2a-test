import { LoginForm } from "@/components/auth/login-form"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Login - AI Agent",
  description: "Entre para acessar o assistente de IA",
}

export default function LoginPage() {
  return <LoginForm />
}
