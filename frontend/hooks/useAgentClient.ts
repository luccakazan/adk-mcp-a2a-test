"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import {
  sendA2ARequest as hostSendA2ARequest,
  subscribeToAgentStream as hostSubscribeToAgentStream,
  type A2AResponse,
  type A2AEvent,
  type SendA2ARequestOptions,
  type StreamSubscription,
} from "@/lib/hostAgentClient"

export interface UseAgentClientReturn {
  /** Send a request to the A2A Host Agent */
  sendA2ARequest: (body: unknown, opts?: SendA2ARequestOptions) => Promise<A2AResponse>
  /** Subscribe to agent stream events (SSE with polling fallback) */
  subscribeToAgentStream: (taskId: string, onEvent: (data: A2AEvent) => void) => StreamSubscription
  /** Whether a request is currently in progress */
  isLoading: boolean
  /** Last error that occurred, if any */
  error: Error | null
  /** Clear the current error */
  clearError: () => void
  /** Active stream subscription reference */
  activeSubscription: StreamSubscription | null
  /** Close active subscription */
  closeSubscription: () => void
}

/**
 * React hook for interacting with the A2A Host Agent
 *
 * Provides:
 * - sendA2ARequest: Send JSON POST requests with loading/error state management
 * - subscribeToAgentStream: Subscribe to SSE streams with automatic fallback to polling
 * - isLoading: Boolean indicating if a request is in progress
 * - error: Any error from the last request
 *
 * @example
 * ```tsx
 * const { sendA2ARequest, subscribeToAgentStream, isLoading, error } = useAgentClient()
 *
 * // Send a message
 * const response = await sendA2ARequest({ type: 'message', content: 'Hello!' })
 *
 * // Subscribe to stream
 * const subscription = subscribeToAgentStream(response.taskId, (event) => {
 *   console.log('Event:', event)
 * })
 *
 * // Cleanup
 * subscription.close()
 * ```
 */
export function useAgentClient(): UseAgentClientReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const subscriptionRef = useRef<StreamSubscription | null>(null)
  const activeRequestRef = useRef(0)

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const closeSubscription = useCallback(() => {
    if (subscriptionRef.current) {
      subscriptionRef.current.close()
      subscriptionRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      closeSubscription()
    }
  }, [closeSubscription])

  const sendA2ARequest = useCallback(
    async (body: unknown, opts?: SendA2ARequestOptions): Promise<A2AResponse> => {
      const requestId = ++activeRequestRef.current
      setIsLoading(true)
      setError(null)

      try {
        const response = await hostSendA2ARequest(body, opts)
        return response
      } catch (e) {
        const err = e instanceof Error ? e : new Error(String(e))
        setError(err)
        throw err
      } finally {
        if (activeRequestRef.current === requestId) {
          setIsLoading(false)
        }
      }
    },
    []
  )

  const subscribeToAgentStream = useCallback(
    (taskId: string, onEvent: (data: A2AEvent) => void): StreamSubscription => {
      // Close any existing subscription
      closeSubscription()

      const subscription = hostSubscribeToAgentStream(taskId, onEvent)
      subscriptionRef.current = subscription

      return {
        close: () => {
          subscription.close()
          if (subscriptionRef.current === subscription) {
            subscriptionRef.current = null
          }
        },
      }
    },
    [closeSubscription]
  )

  return {
    sendA2ARequest,
    subscribeToAgentStream,
    isLoading,
    error,
    clearError,
    activeSubscription: subscriptionRef.current,
    closeSubscription,
  }
}

export default useAgentClient
