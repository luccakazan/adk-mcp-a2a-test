"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Lock, ArrowRight, Bot, Sparkles, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function LoginForm() {
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const normalizedPassword = password.trim()
      if (isLoading) return
      if (!normalizedPassword) {
        setError("Senha obrigatoria")
        return
      }

      setError(null)
      setIsLoading(true)

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: normalizedPassword }),
        })

        const data = (await response.json().catch(() => ({}))) as {
          error?: string
        }

        if (!response.ok) {
          if (response.status === 401) {
            setError(data.error || "Senha incorreta")
          } else if (response.status === 400) {
            setError(data.error || "Senha obrigatoria")
          } else {
            setError(data.error || "Erro ao fazer login")
          }
          return
        }

        router.push("/chat")
        router.refresh()
      } catch (err) {
        console.error("Login error:", err)
        setError("Erro de conexao. Tente novamente.")
      } finally {
        setIsLoading(false)
      }
    },
    [password, isLoading, router]
  )

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center bg-background px-4">
      {/* Background gradient effect */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-primary/3 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md space-y-8">
        {/* Header with icon and title */}
        <div className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-blur-intro">
            <Bot className="w-8 h-8 text-primary" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground text-blur-intro">
              AI Agent Assistant
            </h1>
            <p className="text-muted-foreground text-blur-intro-delay">
              Entre com a senha para acessar
            </p>
          </div>
        </div>

        {/* Info card */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-foreground">Agente Inteligente</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Powered by A2A (Agent-to-Agent) protocol para comunicacao avancada
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-foreground">Conversas Naturais</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Interaja com respostas em tempo real via streaming
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Login form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="password"
                placeholder="Digite a senha de acesso"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 h-12"
                disabled={isLoading}
                autoFocus
              />
            </div>
            {error && (
              <p className="text-sm text-destructive animate-in fade-in slide-in-from-top-1">
                {error}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full h-12 gap-2"
            disabled={!password.trim() || isLoading}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                Entrando...
              </span>
            ) : (
              <>
                Acessar
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </form>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          Acesso restrito. Solicite a senha ao administrador.
        </p>
      </div>
    </main>
  )
}
