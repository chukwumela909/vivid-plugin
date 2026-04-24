/**
 * OpenAI Realtime API WebSocket Client
 * 
 * Handles WebSocket connection to OpenAI's Realtime API for voice conversations
 */

import type {
  RealtimeSessionConfig,
  RealtimeEvent,
  OpenAIFunctionDefinition,
  VividAgentState,
} from './types'

// ============================================================================
// Types
// ============================================================================

export interface RealtimeClientConfig {
  /** Session token from server (ephemeral key) */
  sessionToken: string
  /** Full system prompt */
  instructions: string
  /** Voice to use for responses */
  voice?: RealtimeSessionConfig['voice']
  /** Function definitions */
  tools?: OpenAIFunctionDefinition[]
  /** VAD configuration */
  vadConfig?: {
    threshold?: number
    silenceDurationMs?: number
    prefixPaddingMs?: number
  }
}

export interface RealtimeClientEvents {
  onStateChange: (state: VividAgentState) => void
  onTranscript: (text: string, isFinal: boolean) => void
  onAudioData: (audio: ArrayBuffer) => void
  onFunctionCall: (name: string, args: Record<string, unknown>, callId: string) => void
  onError: (error: Error) => void
  onResponseDone: () => void
}

// ============================================================================
// Client Implementation
// ============================================================================

export class RealtimeClient {
  private ws: WebSocket | null = null
  private config: RealtimeClientConfig
  private events: RealtimeClientEvents
  private state: VividAgentState = 'idle'
  private reconnectAttempts = 0
  private maxReconnectAttempts = 3
  private audioChunks: string[] = []
  private currentResponseId: string | null = null
  private functionCallBuffer: Map<string, { name: string; arguments: string }> = new Map()
  private sessionConfig: Record<string, unknown> | null = null
  private sessionUpdateRetryCount = 0
  private maxSessionUpdateRetries = 10

  private static readonly REALTIME_URL = 'wss://api.openai.com/v1/realtime'
  private static readonly MODEL = 'gpt-realtime'

  constructor(config: RealtimeClientConfig, events: RealtimeClientEvents) {
    this.config = config
    this.events = events
  }

  /**
   * Connect to OpenAI Realtime API
   */
  async connect(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) {
      console.warn('[Vivid] Already connected')
      return
    }

    this.setState('connecting')

    try {
      const url = `${RealtimeClient.REALTIME_URL}?model=${RealtimeClient.MODEL}`

      await new Promise<void>((resolve, reject) => {
        let isOpen = false

        this.ws = new WebSocket(url, [
          'realtime',
          `openai-insecure-api-key.${this.config.sessionToken}`,
        ])

        this.ws.onopen = () => {
          isOpen = true
          this.handleOpen()
          resolve()
        }

        this.ws.onmessage = this.handleMessage.bind(this)

        this.ws.onerror = (event) => {
          this.handleError(event)
          if (!isOpen) {
            reject(new Error('WebSocket connection error'))
          }
        }

        this.ws.onclose = (event) => {
          this.handleClose(event)
          if (!isOpen) {
            reject(new Error(`WebSocket closed before opening: ${event.code} ${event.reason}`))
          }
        }
      })
    } catch (error) {
      this.setState('error')
      this.events.onError(error instanceof Error ? error : new Error(String(error)))
    }
  }

  /**
   * Disconnect from the API
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect')
      this.ws = null
    }
    this.setState('idle')
    this.resetState()
  }

  /**
   * Send audio data to the API
   */
  sendAudio(base64Audio: string): void {
    if (!this.isConnected()) {
      console.warn('[Vivid] Cannot send audio: not connected')
      return
    }

    this.send({
      type: 'input_audio_buffer.append',
      audio: base64Audio,
    })
  }

  /**
   * Commit the audio buffer (for manual turn detection)
   */
  commitAudioBuffer(): void {
    if (!this.isConnected()) return
    this.send({ type: 'input_audio_buffer.commit' })
  }

  /**
   * Clear the audio buffer
   */
  clearAudioBuffer(): void {
    if (!this.isConnected()) return
    this.send({ type: 'input_audio_buffer.clear' })
  }

  /**
   * Send a function call result back to the API
   */
  sendFunctionResult(callId: string, result: unknown): void {
    if (!this.isConnected()) {
      console.warn('[Vivid] Cannot send function result: not connected')
      return
    }

    this.send({
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: callId,
        output: JSON.stringify(result),
      },
    })

    // Trigger response generation after function result
    this.send({ type: 'response.create' })
  }

  /**
   * Cancel the current response
   */
  cancelResponse(): void {
    if (!this.isConnected() || !this.currentResponseId) return
    this.send({ type: 'response.cancel' })
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  /**
   * Get current state
   */
  getState(): VividAgentState {
    return this.state
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private setState(state: VividAgentState): void {
    if (this.state !== state) {
      this.state = state
      this.events.onStateChange(state)
    }
  }

  private send(event: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event))
    }
  }

  private resetState(): void {
    this.audioChunks = []
    this.currentResponseId = null
    this.functionCallBuffer.clear()
  }

  private handleOpen(): void {
    console.log('[Vivid] Connected to OpenAI Realtime')
    this.reconnectAttempts = 0

    this.sessionUpdateRetryCount = 0
    this.sessionConfig = this.buildInitialSessionConfig()
    this.sendSessionUpdate()

    this.setState('ready')
  }

  private buildInitialSessionConfig(): Record<string, unknown> {
    return {
      type: 'realtime',
      model: RealtimeClient.MODEL,
      output_modalities: ['audio'],
      instructions: this.config.instructions,
      audio: {
        input: {
          format: {
            type: 'audio/pcm',
            rate: 24000,
          },
          turn_detection: {
            type: 'semantic_vad',
          },
        },
        output: {
          format: {
            type: 'audio/pcm',
            rate: 24000,
          },
          voice: this.config.voice ?? 'alloy',
        },
      },
      tools:
        this.config.tools?.map((tool) => ({
          type: 'function',
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        })) ?? [],
      tool_choice: 'auto',
    }
  }

  private sendSessionUpdate(): void {
    if (!this.sessionConfig) return

    this.send({
      type: 'session.update',
      session: this.sessionConfig,
    })
  }

  private removePathFromObject(target: Record<string, unknown>, path: string[]): boolean {
    if (path.length === 0) return false

    const [head, ...rest] = path

    if (!(head in target)) return false

    if (rest.length === 0) {
      delete target[head]
      return true
    }

    const next = target[head]
    if (!next || typeof next !== 'object' || Array.isArray(next)) return false

    const removed = this.removePathFromObject(next as Record<string, unknown>, rest)

    if (removed) {
      const nextObj = next as Record<string, unknown>
      if (Object.keys(nextObj).length === 0) {
        delete target[head]
      }
    }

    return removed
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data) as RealtimeEvent
      this.processEvent(data)
    } catch (error) {
      console.error('[Vivid] Error parsing message:', error)
    }
  }

  private processEvent(event: RealtimeEvent): void {
    switch (event.type) {
      case 'session.created':
        console.log('[Vivid] Session created')
        break

      case 'session.updated':
        console.log('[Vivid] Session updated')
        break

      case 'input_audio_buffer.speech_started':
        this.setState('listening')
        break

      case 'input_audio_buffer.speech_stopped':
        this.setState('processing')
        break

      case 'response.created':
        this.currentResponseId = event.response.id
        break

      case 'response.audio.delta':
      case 'response.output_audio.delta':
        this.setState('speaking')
        // Decode base64 audio and send to playback
        this.handleAudioDelta(event.delta)
        break

      case 'response.audio.done':
      case 'response.output_audio.done':
        // Audio for this segment is complete
        break

      case 'response.text.delta':
      case 'response.output_text.delta':
      case 'response.output_audio_transcript.delta':
        // Handle text transcript if needed
        this.events.onTranscript(event.delta, false)
        break

      case 'response.function_call_arguments.delta':
        // Buffer function call arguments
        const existing = this.functionCallBuffer.get(event.call_id)
        if (existing) {
          existing.arguments += event.delta
        } else {
          this.functionCallBuffer.set(event.call_id, {
            name: '',
            arguments: event.delta,
          })
        }
        break

      case 'response.function_call_arguments.done':
        // Function call is complete
        this.handleFunctionCall(event.call_id, event.name, event.arguments)
        break

      case 'response.done':
        this.handleResponseDone(event)
        break

      case 'error':
        console.error('[Vivid] API Error:', event.error)
        this.handleAPIError(event.error)
        break

      default:
        // Log unhandled events for debugging
        console.log('[Vivid] Event:', event.type)
        break
    }
  }

  private handleAudioDelta(base64Audio: string): void {
    try {
      console.log('[Vivid] Audio delta received, length:', base64Audio.length)
      const binaryString = atob(base64Audio)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      this.events.onAudioData(bytes.buffer)
    } catch (error) {
      console.error('[Vivid] Error decoding audio:', error)
    }
  }

  private handleFunctionCall(callId: string, name: string, argsString: string): void {
    try {
      const args = JSON.parse(argsString)
      this.events.onFunctionCall(name, args, callId)
    } catch (error) {
      console.error('[Vivid] Error parsing function arguments:', error)
      // Send error result back
      this.sendFunctionResult(callId, { error: 'Failed to parse function arguments' })
    }
  }

  private handleResponseDone(event: RealtimeEvent & { type: 'response.done' }): void {
    this.currentResponseId = null
    this.functionCallBuffer.clear()
    
    if (event.response.status === 'completed') {
      this.setState('ready')
      this.events.onResponseDone()
    } else if (event.response.status === 'failed') {
      this.setState('error')
    } else {
      this.setState('ready')
    }
  }

  private handleAPIError(error: { type: string; code: string; message: string; param?: string | null }): void {
    if (
      error.code === 'unknown_parameter' &&
      typeof error.param === 'string' &&
      error.param.startsWith('session.') &&
      this.sessionConfig &&
      this.sessionUpdateRetryCount < this.maxSessionUpdateRetries
    ) {
      const path = error.param.replace(/^session\./, '').split('.').filter(Boolean)
      const removed = this.removePathFromObject(this.sessionConfig, path)

      if (removed) {
        this.sessionUpdateRetryCount += 1
        console.warn(
          `[Vivid] Retrying session.update without unsupported parameter: ${error.param}`
        )
        this.sendSessionUpdate()
        return
      }
    }

    this.events.onError(new Error(`${error.code}: ${error.message}`))
    
    if (error.code === 'session_expired' || error.code === 'invalid_api_key') {
      this.setState('error')
      this.disconnect()
    }
  }

  private handleError(event: Event): void {
    console.error('[Vivid] WebSocket error:', event)
    this.events.onError(new Error('WebSocket connection error'))
  }

  private handleClose(event: CloseEvent): void {
    console.log('[Vivid] WebSocket closed:', event.code, event.reason)
    
    if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
      // Unexpected close, attempt reconnect
      this.reconnectAttempts++
      console.log(`[Vivid] Reconnecting (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`)
      setTimeout(() => this.connect(), 1000 * this.reconnectAttempts)
    } else {
      this.setState('idle')
      this.resetState()
    }
  }
}

/**
 * Create a new RealtimeClient instance
 */
export function createRealtimeClient(
  config: RealtimeClientConfig,
  events: RealtimeClientEvents
): RealtimeClient {
  return new RealtimeClient(config, events)
}
