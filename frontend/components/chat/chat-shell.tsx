"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { MessageSquareDashed } from "lucide-react"
import { MessageList } from "./message-list"
import { Composer, type AIModel } from "./composer"
import { Button } from "@/components/ui/button"
import { useAgentClient } from "@/hooks/useAgentClient"
import type { A2AEvent, StreamSubscription } from "@/lib/hostAgentClient"

// Data model for messages
export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  createdAt: Date
  imageData?: string
  audioUrl?: string
  meta?: Record<string, unknown>
}

// localStorage key for persisting messages
const STORAGE_KEY = "chat-messages"
const MODEL_STORAGE_KEY = "chat-selected-model"

// Generates a unique ID for messages
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function getResponseContent(response: Record<string, unknown>): string {
  const content = response.content
  if (typeof content === "string" && content.length > 0) return content

  const message = response.message
  if (typeof message === "string" && message.length > 0) return message

  return ""
}

function getResponseTaskId(response: Record<string, unknown>): string | null {
  const taskId = response.taskId
  return typeof taskId === "string" && taskId.length > 0 ? taskId : null
}

export function ChatShell() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedModel, setSelectedModel] = useState<AIModel>("google/gemini-2.0-flash-001")
  const [isLoaded, setIsLoaded] = useState(false)
  
  // A2A client hook
  const { sendA2ARequest, subscribeToAgentStream } = useAgentClient()
  const subscriptionRef = useRef<StreamSubscription | null>(null)
  const currentAssistantIdRef = useRef<string | null>(null)
  const currentContextIdRef = useRef<string | null>(null)
  const currentTaskIdRef = useRef<string | null>(null)

  // Load messages from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        const messagesWithDates = parsed.map((msg: Message) => ({
          ...msg,
          createdAt: new Date(msg.createdAt),
        }))
        setMessages(messagesWithDates)
      }
      const savedModel = localStorage.getItem(MODEL_STORAGE_KEY) as AIModel | null
      if (savedModel) {
        setSelectedModel(savedModel)
      }
    } catch (e) {
      console.error("Failed to load from localStorage:", e)
    } finally {
      setIsLoaded(true)
    }
  }, [])

  // Persist messages to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
    } catch (e) {
      console.error("Failed to save messages to localStorage:", e)
    }
  }, [messages])

  // Cleanup subscription on unmount
  useEffect(() => {
    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.close()
      }
    }
  }, [])

  const handleModelChange = useCallback((model: AIModel) => {
    setSelectedModel(model)
    localStorage.setItem(MODEL_STORAGE_KEY, model)
  }, [])

  // Handle streaming events from A2A
  const handleStreamEvent = useCallback((event: A2AEvent) => {
    const assistantId = currentAssistantIdRef.current
    if (!assistantId) return

    const eventData =
      event.data && typeof event.data === "object"
        ? (event.data as Record<string, unknown>)
        : null

    if (eventData) {
      if (typeof eventData.contextId === "string" && eventData.contextId.length > 0) {
        currentContextIdRef.current = eventData.contextId
      }
      if (typeof eventData.taskId === "string" && eventData.taskId.length > 0) {
        currentTaskIdRef.current = eventData.taskId
      }
    }

    if (event.type === "content" || event.type === "text" || event.type === "chunk") {
      // Append content chunk
      const chunk = typeof event.data === "string" ? event.data : (event.data as { text?: string })?.text || ""
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId ? { ...msg, content: msg.content + chunk } : msg
        )
      )
    } else if (event.type === "audio") {
      // Handle audio response
      const audioUrl = typeof event.data === "string" ? event.data : (event.data as { url?: string })?.url
      if (audioUrl) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId ? { ...msg, audioUrl } : msg
          )
        )
      }
    } else if (event.type === "done" || event.type === "complete" || event.type === "end") {
      // Stream completed
      setIsStreaming(false)
      if (subscriptionRef.current) {
        subscriptionRef.current.close()
        subscriptionRef.current = null
      }
    } else if (event.type === "error") {
      // Handle error
      const errorMsg = typeof event.data === "string" ? event.data : (event.data as { message?: string })?.message || "An error occurred"
      setError(errorMsg)
      setIsStreaming(false)
      if (subscriptionRef.current) {
        subscriptionRef.current.close()
        subscriptionRef.current = null
      }
    }
  }, [])

  // Send a message to the A2A Host Agent
  const sendMessage = useCallback(
    async (content: string, imageData?: string) => {
      if ((!content.trim() && !imageData) || isStreaming) return

      setError(null)

      const userMessage: Message = {
        id: generateId(),
        role: "user",
        content: content.trim() || "Describe this image",
        createdAt: new Date(),
        imageData,
      }

      const assistantMessage: Message = {
        id: generateId(),
        role: "assistant",
        content: "",
        createdAt: new Date(),
      }

      currentAssistantIdRef.current = assistantMessage.id

      const newMessages = [...messages, userMessage, assistantMessage]
      setMessages(newMessages)
      setIsStreaming(true)

      try {
        // Build A2A request payload
        const payload: Record<string, unknown> = {
          type: "message",
          content: userMessage.content,
          model: selectedModel,
          history: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }

        if (currentContextIdRef.current) {
          payload.contextId = currentContextIdRef.current
        }
        if (currentTaskIdRef.current) {
          payload.taskId = currentTaskIdRef.current
        }

        if (imageData) {
          payload.imageData = imageData
        }

        // Send request to A2A Host Agent
        const response = await sendA2ARequest(payload)
        const responseRecord = response as Record<string, unknown>
        const responseContent = getResponseContent(responseRecord)
        const taskId = getResponseTaskId(responseRecord)
        if (taskId) {
          currentTaskIdRef.current = taskId
        }
        if (
          typeof responseRecord.contextId === "string" &&
          responseRecord.contextId.length > 0
        ) {
          currentContextIdRef.current = responseRecord.contextId
        }

        // Handle immediate response (non-streaming)
        if (responseContent) {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessage.id
                ? {
                    ...msg,
                    content: responseContent,
                    audioUrl:
                      typeof responseRecord.audioUrl === "string"
                        ? responseRecord.audioUrl
                        : undefined,
                  }
                : msg
            )
          )
        }

        // If taskId is returned, subscribe to stream
        if (taskId && !responseContent) {
          subscriptionRef.current = subscribeToAgentStream(taskId, handleStreamEvent)
        } else if (!responseContent) {
          // No content and no taskId means something went wrong
          setError("No response received from agent")
          setMessages((prev) => prev.filter((msg) => msg.id !== assistantMessage.id))
          setIsStreaming(false)
        } else {
          setIsStreaming(false)
        }
      } catch (e) {
        console.error("Error sending message:", e)
        const message = e instanceof Error ? e.message : "An error occurred"
        if (message.toLowerCase().includes("timed out")) {
          setError("AGENT_TIMEOUT: the agent took too long to respond")
        } else if (
          message.toLowerCase().includes("failed to fetch") ||
          message.toLowerCase().includes("network")
        ) {
          setError("AGENT_UNAVAILABLE: unable to reach the host agent")
        } else {
          setError(message)
        }
        setMessages((prev) => prev.filter((msg) => msg.id !== assistantMessage.id))
        setIsStreaming(false)
      }
    },
    [messages, isStreaming, selectedModel, sendA2ARequest, subscribeToAgentStream, handleStreamEvent]
  )

  const retry = useCallback(() => {
    if (messages.length === 0) return
    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user")
    if (lastUserMessage) {
      const index = messages.findIndex((m) => m.id === lastUserMessage.id)
      setMessages(messages.slice(0, index))
      setError(null)
      setTimeout(() => sendMessage(lastUserMessage.content, lastUserMessage.imageData), 100)
    }
  }, [messages, sendMessage])

  const stopStreaming = useCallback(() => {
    // Close the A2A stream subscription
    if (subscriptionRef.current) {
      subscriptionRef.current.close()
      subscriptionRef.current = null
    }
    setIsStreaming(false)
    
    // Mark the current assistant message as cancelled if empty
    const assistantId = currentAssistantIdRef.current
    if (assistantId) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId && !msg.content
            ? { ...msg, content: "[Cancelado]" }
            : msg
        )
      )
    }
  }, [])

  const clearChat = useCallback(() => {
    setMessages([])
    setError(null)
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  return (
    <div
      className="relative h-dvh bg-stone-50"
      style={{
        boxShadow:
          "rgba(14, 63, 126, 0.04) 0px 0px 0px 1px, rgba(42, 51, 69, 0.04) 0px 1px 1px -0.5px, rgba(42, 51, 70, 0.04) 0px 3px 3px -1.5px, rgba(42, 51, 70, 0.04) 0px 6px 6px -3px, rgba(14, 63, 126, 0.04) 0px 12px 12px -6px, rgba(14, 63, 126, 0.04) 0px 24px 24px -12px",
      }}
    >
      <Button
        onClick={clearChat}
        variant="ghost"
        size="icon"
        className="absolute top-4 left-4 z-20 h-10 w-10 rounded-full bg-zinc-100 hover:bg-zinc-200 text-stone-600"
        aria-label="Reset chat"
      >
        <MessageSquareDashed className="w-5 h-5" />
      </Button>

      <MessageList messages={messages} isStreaming={isStreaming} error={error} onRetry={retry} isLoaded={isLoaded} />

      <Composer
        onSend={sendMessage}
        onStop={stopStreaming}
        isStreaming={isStreaming}
        disabled={!!error}
        selectedModel={selectedModel}
        onModelChange={handleModelChange}
      />
    </div>
  )
}
