/**
 * Vivid Voice Agent SDK - Core Types
 * 
 * @packageDocumentation
 */

// ============================================================================
// Function Registration Types
// ============================================================================

/**
 * JSON Schema type for function parameters
 */
export interface JSONSchemaProperty {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array'
  description?: string
  enum?: string[]
  items?: JSONSchemaProperty
  properties?: Record<string, JSONSchemaProperty>
  required?: string[]
}

/**
 * JSON Schema definition for function parameters
 */
export interface JSONSchema {
  type: 'object'
  properties: Record<string, JSONSchemaProperty>
  required?: string[]
}

/**
 * Configuration for a single voice-callable function
 */
export interface VoiceFunctionConfig<TParams = Record<string, unknown>, TResult = unknown> {
  /** Unique name for the function (used by AI to call it) */
  name: string
  /** Human-readable description for AI to understand when to use this function */
  description: string
  /** JSON Schema defining the function's parameters */
  parameters: JSONSchema
  /** 
   * The function handler to execute
   * For server functions, this runs on the server via Server Actions
   */
  handler: (params: TParams) => Promise<TResult> | TResult
  /**
   * Where the function should execute
   * - 'client': Runs directly in the browser (for UI actions, navigation)
   * - 'server': Runs on the server via Next.js Server Actions (for DB, APIs with secrets)
   * @default 'client'
   */
  executionContext?: 'client' | 'server'
}

/**
 * OpenAI-compatible function definition (generated from VoiceFunctionConfig)
 */
export interface OpenAIFunctionDefinition {
  name: string
  description: string
  parameters: JSONSchema
}

// ============================================================================
// Provider Configuration Types
// ============================================================================

/**
 * User information passed to platform context function
 * Compatible with Clerk's User type
 */
export interface VividUser {
  id: string
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  imageUrl?: string
  // Allow passthrough of any other Clerk user properties
  [key: string]: unknown
}

/**
 * Platform context generator function type
 */
export type PlatformContextGenerator = (
  user: VividUser | null,
  pathname: string
) => string | Promise<string>

/**
 * Main Vivid Provider configuration
 */
export interface VividConfig {
  /** 
   * Require user authentication via Clerk before allowing voice agent access
   * @default false
   */
  requireAuth?: boolean
  
  /**
   * Platform-specific context generator
   * Called on each session start to build the platform portion of the system prompt
   */
  platformContext?: PlatformContextGenerator
  
  /**
   * Array of functions the voice agent can call
   */
  functions?: VoiceFunctionConfig[]
  
  /**
   * Callback when unauthenticated user attempts to use the agent
   */
  onAuthRequired?: () => void
  
  /**
   * Custom CSS classes for widget styling
   */
  classNames?: VividWidgetClassNames
  
  /**
   * Enable conversation persistence in localStorage
   * @default true
   */
  persistConversation?: boolean
  
  /**
   * Maximum number of conversation turns to persist
   * @default 50
   */
  maxHistoryLength?: number
}

// ============================================================================
// Widget & UI Types
// ============================================================================

/**
 * Custom class names for widget customization
 */
export interface VividWidgetClassNames {
  /** Root container */
  container?: string
  /** Microphone button */
  button?: string
  /** Active/listening state button */
  buttonActive?: string
  /** Transcript display area */
  transcript?: string
  /** Status indicator */
  status?: string
  /** Audio visualizer */
  visualizer?: string
}

/**
 * Widget position on screen
 */
export interface WidgetPosition {
  bottom?: number | string
  right?: number | string
  left?: number | string
  top?: number | string
}

/**
 * Widget component props
 */
export interface VividWidgetProps {
  /** Custom position override */
  position?: WidgetPosition
  /** Show transcript of conversation */
  showTranscript?: boolean
  /** Custom class names */
  classNames?: VividWidgetClassNames
  /** Size of the main button */
  size?: 'sm' | 'md' | 'lg'
}

// ============================================================================
// Session & State Types
// ============================================================================

/**
 * Current state of the voice agent
 */
export type VividAgentState = 
  | 'idle'           // Not connected
  | 'connecting'     // Establishing WebSocket connection
  | 'ready'          // Connected, waiting for user
  | 'listening'      // User is speaking
  | 'processing'     // AI is thinking/processing
  | 'speaking'       // AI is responding with audio
  | 'error'          // Error state

/**
 * A single turn in the conversation
 */
export interface ConversationTurn {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  /** Function calls made during this turn */
  functionCalls?: FunctionCallRecord[]
}

/**
 * Record of a function call and its result
 */
export interface FunctionCallRecord {
  name: string
  arguments: Record<string, unknown>
  result?: unknown
  error?: string
  executionTime?: number
}

/**
 * Persisted conversation data
 */
export interface PersistedConversation {
  sessionId: string
  turns: ConversationTurn[]
  lastUpdated: number
}

// ============================================================================
// Hook Return Types
// ============================================================================

/**
 * Return type for useVivid hook
 */
export interface UseVividReturn {
  /** Current agent state */
  state: VividAgentState
  /** Whether currently connected to OpenAI Realtime */
  isConnected: boolean
  /** Whether the agent is listening to user speech */
  isListening: boolean
  /** Whether the agent is currently speaking */
  isSpeaking: boolean
  /** Conversation history */
  conversation: ConversationTurn[]
  /** Most recent transcript text */
  lastTranscript: string | null
  /** Current error if any */
  error: Error | null
  
  // Actions
  /** Start a new voice session */
  startSession: () => Promise<void>
  /** End the current session */
  endSession: () => void
  /** Clear conversation history */
  clearHistory: () => void
  /** Manually trigger listening (if not using VAD) */
  startListening: () => void
  /** Stop listening */
  stopListening: () => void
}

// ============================================================================
// OpenAI Realtime API Types
// ============================================================================

/**
 * OpenAI Realtime session configuration
 */
export interface RealtimeSessionConfig {
  type: 'realtime'
  model: 'gpt-realtime' | 'gpt-realtime-mini'
  output_modalities: ('text' | 'audio')[]
  instructions: string
  audio: {
    input: {
      format: {
        type: 'audio/pcm'
        rate?: number
      }
      turn_detection: {
        type: 'semantic_vad' | 'server_vad'
        threshold?: number
        prefix_padding_ms?: number
        silence_duration_ms?: number
        interrupt_response?: boolean
        create_response?: boolean
      } | null
    }
    output: {
      format: {
        type: 'audio/pcm'
      }
      voice: 'alloy' | 'ash' | 'ballad' | 'coral' | 'echo' | 'sage' | 'shimmer' | 'verse' | 'marin' | 'cedar'
    }
  }
  tools: OpenAIFunctionDefinition[]
  tool_choice: 'auto' | 'none' | 'required'
  temperature: number
  max_response_output_tokens: number | 'inf'
}

/**
 * OpenAI Realtime API event types
 */
export type RealtimeEvent = 
  | RealtimeSessionCreatedEvent
  | RealtimeSessionUpdatedEvent
  | RealtimeInputAudioBufferSpeechStartedEvent
  | RealtimeInputAudioBufferSpeechStoppedEvent
  | RealtimeResponseCreatedEvent
  | RealtimeResponseAudioDeltaEvent
  | RealtimeResponseAudioDoneEvent
  | RealtimeResponseTextDeltaEvent
  | RealtimeResponseOutputAudioDeltaEvent
  | RealtimeResponseOutputAudioDoneEvent
  | RealtimeResponseOutputTextDeltaEvent
  | RealtimeResponseOutputAudioTranscriptDeltaEvent
  | RealtimeResponseFunctionCallArgumentsDeltaEvent
  | RealtimeResponseFunctionCallArgumentsDoneEvent
  | RealtimeResponseDoneEvent
  | RealtimeErrorEvent

export interface RealtimeSessionCreatedEvent {
  type: 'session.created'
  session: Partial<RealtimeSessionConfig>
}

export interface RealtimeSessionUpdatedEvent {
  type: 'session.updated'
  session: Partial<RealtimeSessionConfig>
}

export interface RealtimeInputAudioBufferSpeechStartedEvent {
  type: 'input_audio_buffer.speech_started'
  audio_start_ms: number
  item_id: string
}

export interface RealtimeInputAudioBufferSpeechStoppedEvent {
  type: 'input_audio_buffer.speech_stopped'
  audio_end_ms: number
  item_id: string
}

export interface RealtimeResponseCreatedEvent {
  type: 'response.created'
  response: {
    id: string
    status: string
  }
}

export interface RealtimeResponseAudioDeltaEvent {
  type: 'response.audio.delta'
  response_id: string
  item_id: string
  output_index: number
  content_index: number
  delta: string // base64 encoded audio
}

export interface RealtimeResponseAudioDoneEvent {
  type: 'response.audio.done'
  response_id: string
  item_id: string
  output_index: number
  content_index: number
}

export interface RealtimeResponseTextDeltaEvent {
  type: 'response.text.delta'
  response_id: string
  item_id: string
  output_index: number
  content_index: number
  delta: string
}

export interface RealtimeResponseOutputAudioDeltaEvent {
  type: 'response.output_audio.delta'
  response_id: string
  item_id: string
  output_index: number
  content_index: number
  delta: string // base64 encoded audio
}

export interface RealtimeResponseOutputAudioDoneEvent {
  type: 'response.output_audio.done'
  response_id: string
  item_id: string
  output_index: number
  content_index: number
}

export interface RealtimeResponseOutputTextDeltaEvent {
  type: 'response.output_text.delta'
  response_id: string
  item_id: string
  output_index: number
  content_index: number
  delta: string
}

export interface RealtimeResponseOutputAudioTranscriptDeltaEvent {
  type: 'response.output_audio_transcript.delta'
  response_id: string
  item_id: string
  output_index: number
  content_index: number
  delta: string
}

export interface RealtimeResponseFunctionCallArgumentsDeltaEvent {
  type: 'response.function_call_arguments.delta'
  response_id: string
  item_id: string
  output_index: number
  call_id: string
  delta: string
}

export interface RealtimeResponseFunctionCallArgumentsDoneEvent {
  type: 'response.function_call_arguments.done'
  response_id: string
  item_id: string
  output_index: number
  call_id: string
  name: string
  arguments: string
}

export interface RealtimeResponseDoneEvent {
  type: 'response.done'
  response: {
    id: string
    status: 'completed' | 'cancelled' | 'failed' | 'incomplete'
    output: Array<{
      type: 'message' | 'function_call'
      content?: Array<{
        type: 'text' | 'audio'
        text?: string
        transcript?: string
      }>
      name?: string
      arguments?: string
      call_id?: string
    }>
  }
}

export interface RealtimeErrorEvent {
  type: 'error'
  error: {
    type: string
    code: string
    message: string
    param?: string
  }
}

// ============================================================================
// Internal Types
// ============================================================================

/**
 * Internal context value for VividProvider
 */
export interface VividContextValue extends UseVividReturn {
  config: VividConfig
  registerFunction: (fn: VoiceFunctionConfig) => void
  unregisterFunction: (name: string) => void
}
