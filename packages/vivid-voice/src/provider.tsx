'use client'

/**
 * Vivid Voice Agent Provider
 * 
 * React context provider for the Vivid voice agent
 */

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
  type ReactNode,
} from 'react'

import type {
  VividConfig,
  VividContextValue,
  VividAgentState,
  VoiceFunctionConfig,
  ConversationTurn,
  VividUser,
  FunctionCallRecord,
} from './types'
import { FunctionRegistry, executeFunction } from './functions'
import { buildSystemPrompt, generateFunctionInstructions } from './prompt'
import { RealtimeClient, type RealtimeClientConfig } from './realtime-client'
import { AudioCapture, AudioPlayback } from './audio'
import {
  ConversationStore,
  createUserTurn,
  createAssistantTurn,
  formatConversationForContext,
} from './persistence'

// ============================================================================
// Context
// ============================================================================

const VividContext = createContext<VividContextValue | null>(null)

// ============================================================================
// Provider Props
// ============================================================================

export interface VividProviderProps extends VividConfig {
  children: ReactNode
  /**
   * Token endpoint URL - defaults to /api/vivid/token
   * The endpoint should return { token: string } or { sessionToken: string }
   */
  tokenEndpoint?: string
  /**
   * Voice to use for Vivid's responses
   * @default 'alloy'
   */
  voice?: 'alloy' | 'ash' | 'ballad' | 'coral' | 'echo' | 'sage' | 'shimmer' | 'verse' | 'marin' | 'cedar'
  /**
   * Clerk user object (if using Clerk)
   * Pass from useUser() hook in your app
   */
  user?: VividUser | null
  /**
   * Whether user is signed in (if using Clerk)
   * Pass from useAuth() hook in your app
   */
  isSignedIn?: boolean
  /**
   * Current pathname for context
   * Pass from usePathname() hook in your app
   */
  pathname?: string
}

// ============================================================================
// Provider Component
// ============================================================================

export function VividProvider({
  children,
  tokenEndpoint = '/api/vivid/token',
  voice = 'alloy',
  user = null,
  isSignedIn = true,
  pathname = '/',
  requireAuth = false,
  platformContext,
  functions = [],
  onAuthRequired,
  persistConversation = true,
  maxHistoryLength = 50,
  classNames,
}: VividProviderProps) {
  // ============================================================================
  // State
  // ============================================================================
  
  const [state, setState] = useState<VividAgentState>('idle')
  const [conversation, setConversation] = useState<ConversationTurn[]>([])
  const [lastTranscript, setLastTranscript] = useState<string | null>(null)
  const [error, setError] = useState<Error | null>(null)

  // ============================================================================
  // Refs
  // ============================================================================
  
  const clientRef = useRef<RealtimeClient | null>(null)
  const audioCapture = useRef<AudioCapture | null>(null)
  const audioPlayback = useRef<AudioPlayback | null>(null)
  const functionRegistry = useRef(new FunctionRegistry())
  const conversationStore = useRef<ConversationStore | null>(null)
  const currentTranscript = useRef<string>('')
  const pendingFunctionCalls = useRef<FunctionCallRecord[]>([])

  // ============================================================================
  // Initialization
  // ============================================================================

  // Initialize conversation store
  useEffect(() => {
    if (persistConversation) {
      conversationStore.current = new ConversationStore({ maxHistory: maxHistoryLength })
      const savedConversation = conversationStore.current.load()
      if (savedConversation.length > 0) {
        setConversation(savedConversation)
      }
    }
  }, [persistConversation, maxHistoryLength])

  // Register provided functions
  useEffect(() => {
    functionRegistry.current.clear()
    functionRegistry.current.registerAll(functions)
  }, [functions])

  // ============================================================================
  // Session Management
  // ============================================================================

  const startSession = useCallback(async () => {
    // Auth check
    if (requireAuth && !isSignedIn) {
      onAuthRequired?.()
      setError(new Error('Authentication required'))
      return
    }

    try {
      setState('connecting')
      setError(null)

      // Fetch session token from backend
      const tokenResponse = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user?.id }),
      })

      if (!tokenResponse.ok) {
        throw new Error(`Failed to get session token: ${tokenResponse.statusText}`)
      }

      const { token, sessionToken } = await tokenResponse.json()
      const apiToken = token || sessionToken

      if (!apiToken) {
        throw new Error('No session token received')
      }

      // Build system prompt
      const basePrompt = await buildSystemPrompt(platformContext, user, pathname)
      const functionInstructions = generateFunctionInstructions(
        functionRegistry.current.getAll().map((f) => f.name)
      )
      const conversationContext = formatConversationForContext(conversation)
      const fullInstructions = basePrompt + functionInstructions + conversationContext

      // Initialize audio playback
      audioPlayback.current = new AudioPlayback({
        onPlaybackStart: () => setState('speaking'),
        onPlaybackEnd: () => {
          if (clientRef.current?.getState() !== 'listening') {
            setState('ready')
          }
        },
      })
      await audioPlayback.current.init()

      // Create realtime client
      const clientConfig: RealtimeClientConfig = {
        sessionToken: apiToken,
        instructions: fullInstructions,
        voice,
        tools: functionRegistry.current.toOpenAITools(),
      }

      clientRef.current = new RealtimeClient(clientConfig, {
        onStateChange: (newState) => setState(newState),
        onTranscript: (text, isFinal) => {
          if (isFinal) {
            setLastTranscript(text)
          }
          currentTranscript.current += text
        },
        onAudioData: (audio) => {
          audioPlayback.current?.enqueue(audio)
        },
        onFunctionCall: handleFunctionCall,
        onError: (err) => setError(err),
        onResponseDone: handleResponseDone,
      })

      await clientRef.current.connect()

      // Initialize audio capture
      audioCapture.current = new AudioCapture({
        onAudioData: (base64Audio) => {
          clientRef.current?.sendAudio(base64Audio)
        },
        onError: (err) => setError(err),
      })

      await audioCapture.current.start()

    } catch (err) {
      setState('error')
      setError(err instanceof Error ? err : new Error(String(err)))
      console.error('[Vivid] Failed to start session:', err)
    }
  }, [
    requireAuth,
    isSignedIn,
    onAuthRequired,
    tokenEndpoint,
    user,
    platformContext,
    pathname,
    voice,
    conversation,
  ])

  const endSession = useCallback(() => {
    // Stop audio
    audioCapture.current?.stop()
    audioPlayback.current?.dispose()
    audioCapture.current = null
    audioPlayback.current = null

    // Disconnect client
    clientRef.current?.disconnect()
    clientRef.current = null

    // Reset state
    setState('idle')
    currentTranscript.current = ''
    pendingFunctionCalls.current = []
  }, [])

  // ============================================================================
  // Function Call Handling
  // ============================================================================

  const handleFunctionCall = useCallback(
    async (name: string, args: Record<string, unknown>, callId: string) => {
      console.log(`[Vivid] Function call: ${name}`, args)

      const startTime = performance.now()
      const fnConfig = functionRegistry.current.get(name)

      if (!fnConfig) {
        console.error(`[Vivid] Function not found: ${name}`)
        clientRef.current?.sendFunctionResult(callId, {
          error: `Function "${name}" not found`,
        })
        return
      }

      try {
        let result: unknown

        if (fnConfig.executionContext === 'server') {
          // Execute via Server Action bridge
          const response = await fetch('/api/vivid/function', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, args }),
          })

          if (!response.ok) {
            throw new Error(`Server function failed: ${response.statusText}`)
          }

          const data = await response.json()
          result = data.result
        } else {
          // Execute client-side
          const execResult = await executeFunction(functionRegistry.current, name, args)
          if (!execResult.success) {
            throw new Error(execResult.error)
          }
          result = execResult.result
        }

        // Track function call
        pendingFunctionCalls.current.push({
          name,
          arguments: args,
          result,
          executionTime: performance.now() - startTime,
        })

        // Send result back to API
        clientRef.current?.sendFunctionResult(callId, result)

      } catch (err) {
        const error = err instanceof Error ? err.message : String(err)
        
        pendingFunctionCalls.current.push({
          name,
          arguments: args,
          error,
          executionTime: performance.now() - startTime,
        })

        clientRef.current?.sendFunctionResult(callId, { error })
      }
    },
    []
  )

  const handleResponseDone = useCallback(() => {
    // Save conversation turn
    if (currentTranscript.current) {
      const turn = createAssistantTurn(
        currentTranscript.current,
        pendingFunctionCalls.current.length > 0
          ? [...pendingFunctionCalls.current]
          : undefined
      )

      setConversation((prev) => {
        const updated = [...prev, turn]
        conversationStore.current?.save(updated)
        return updated
      })
    }

    // Reset for next response
    currentTranscript.current = ''
    pendingFunctionCalls.current = []
  }, [])

  // ============================================================================
  // Conversation Management
  // ============================================================================

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _addUserTurn = useCallback((content: string) => {
    const turn = createUserTurn(content)
    setConversation((prev) => {
      const updated = [...prev, turn]
      conversationStore.current?.save(updated)
      return updated
    })
  }, [])

  const clearHistory = useCallback(() => {
    setConversation([])
    conversationStore.current?.clear()
  }, [])

  // ============================================================================
  // Manual Controls
  // ============================================================================

  const startListening = useCallback(() => {
    if (audioCapture.current && !audioCapture.current.isActive()) {
      audioCapture.current.start()
    }
  }, [])

  const stopListening = useCallback(() => {
    if (audioCapture.current?.isActive()) {
      audioCapture.current.stop()
      clientRef.current?.commitAudioBuffer()
    }
  }, [])

  // ============================================================================
  // Function Registration (dynamic)
  // ============================================================================

  const registerFunction = useCallback((fn: VoiceFunctionConfig) => {
    functionRegistry.current.register(fn)
  }, [])

  const unregisterFunction = useCallback((name: string) => {
    functionRegistry.current.unregister(name)
  }, [])

  // ============================================================================
  // Cleanup
  // ============================================================================

  useEffect(() => {
    return () => {
      endSession()
    }
  }, [endSession])

  // ============================================================================
  // Context Value
  // ============================================================================

  const contextValue = useMemo<VividContextValue>(
    () => ({
      state,
      isConnected: state !== 'idle' && state !== 'error' && state !== 'connecting',
      isListening: state === 'listening',
      isSpeaking: state === 'speaking',
      conversation,
      lastTranscript,
      error,
      startSession,
      endSession,
      clearHistory,
      startListening,
      stopListening,
      config: {
        requireAuth,
        platformContext,
        functions,
        onAuthRequired,
        classNames,
        persistConversation,
        maxHistoryLength,
      },
      registerFunction,
      unregisterFunction,
    }),
    [
      state,
      conversation,
      lastTranscript,
      error,
      startSession,
      endSession,
      clearHistory,
      startListening,
      stopListening,
      requireAuth,
      platformContext,
      functions,
      onAuthRequired,
      classNames,
      persistConversation,
      maxHistoryLength,
      registerFunction,
      unregisterFunction,
    ]
  )

  return (
    <VividContext.Provider value={contextValue}>
      {children}
    </VividContext.Provider>
  )
}

// ============================================================================
// Hook
// ============================================================================

/**
 * Access the Vivid voice agent context
 */
export function useVivid(): VividContextValue {
  const context = useContext(VividContext)
  
  if (!context) {
    throw new Error('useVivid must be used within a VividProvider')
  }
  
  return context
}

/**
 * Check if Vivid provider is available
 */
export function useVividOptional(): VividContextValue | null {
  return useContext(VividContext)
}
