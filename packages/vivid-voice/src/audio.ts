/**
 * Audio Handling Utilities
 * 
 * Manages microphone input capture and audio playback for voice conversations
 */

// ============================================================================
// Types
// ============================================================================

export interface AudioCaptureConfig {
  sampleRate?: number
  channelCount?: number
  onAudioData: (base64Audio: string) => void
  onError: (error: Error) => void
}

export interface AudioPlaybackConfig {
  sampleRate?: number
  onPlaybackStart?: () => void
  onPlaybackEnd?: () => void
}

// ============================================================================
// Audio Capture (Microphone)
// ============================================================================

/**
 * Captures audio from the microphone and converts to PCM16 base64
 */
export class AudioCapture {
  private stream: MediaStream | null = null
  private audioContext: AudioContext | null = null
  private processor: ScriptProcessorNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private config: AudioCaptureConfig
  private isCapturing = false

  constructor(config: AudioCaptureConfig) {
    this.config = {
      sampleRate: 24000, // OpenAI Realtime expects 24kHz
      channelCount: 1,
      ...config,
    }
  }

  /**
   * Start capturing audio from the microphone
   */
  async start(): Promise<void> {
    if (this.isCapturing) {
      console.warn('[Vivid Audio] Already capturing')
      return
    }

    try {
      // Request microphone access
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.config.sampleRate,
          channelCount: this.config.channelCount,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      // Create audio context
      this.audioContext = new AudioContext({
        sampleRate: this.config.sampleRate,
      })

      // Create source from microphone stream
      this.source = this.audioContext.createMediaStreamSource(this.stream)

      // Create processor node for raw audio data
      // Note: ScriptProcessorNode is deprecated but AudioWorklet requires more setup
      // TODO: Migrate to AudioWorklet for better performance
      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1)

      this.processor.onaudioprocess = (event) => {
        if (!this.isCapturing) return

        const inputData = event.inputBuffer.getChannelData(0)
        const pcm16 = this.floatTo16BitPCM(inputData)
        const base64 = this.arrayBufferToBase64(pcm16.buffer as ArrayBuffer)
        this.config.onAudioData(base64)
      }

      // Connect the audio graph
      this.source.connect(this.processor)
      this.processor.connect(this.audioContext.destination)

      this.isCapturing = true
      console.log('[Vivid Audio] Capture started')
    } catch (error) {
      this.config.onError(
        error instanceof Error ? error : new Error('Failed to start audio capture')
      )
    }
  }

  /**
   * Stop capturing audio
   */
  stop(): void {
    this.isCapturing = false

    if (this.processor) {
      this.processor.disconnect()
      this.processor = null
    }

    if (this.source) {
      this.source.disconnect()
      this.source = null
    }

    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop())
      this.stream = null
    }

    console.log('[Vivid Audio] Capture stopped')
  }

  /**
   * Check if currently capturing
   */
  isActive(): boolean {
    return this.isCapturing
  }

  /**
   * Convert float32 audio data to 16-bit PCM
   */
  private floatTo16BitPCM(float32Array: Float32Array): Int16Array {
    const int16Array = new Int16Array(float32Array.length)
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]))
      int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff
    }
    return int16Array
  }

  /**
   * Convert ArrayBuffer to base64 string
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer)
    let binary = ''
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary)
  }
}

// ============================================================================
// Audio Playback (Speaker)
// ============================================================================

/**
 * Plays PCM16 audio data received from the API
 */
export class AudioPlayback {
  private audioContext: AudioContext | null = null
  private config: AudioPlaybackConfig
  private isPlaying = false
  private audioQueue: AudioBuffer[] = []
  private currentSource: AudioBufferSourceNode | null = null
  private nextStartTime = 0

  constructor(config: AudioPlaybackConfig = {}) {
    this.config = {
      sampleRate: 24000, // OpenAI Realtime outputs 24kHz
      ...config,
    }
  }

  /**
   * Initialize the audio context (must be called after user interaction)
   */
  async init(): Promise<void> {
    if (this.audioContext) return

    this.audioContext = new AudioContext({
      sampleRate: this.config.sampleRate,
    })

    // Resume context if suspended (autoplay policy)
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume()
    }
    console.log('[Vivid Audio] Playback initialized, state:', this.audioContext.state, 'sampleRate:', this.audioContext.sampleRate)
  }

  /**
   * Add audio data to the playback queue
   */
  async enqueue(pcm16Buffer: ArrayBuffer): Promise<void> {
    if (!this.audioContext) {
      await this.init()
    }

    // Resume if suspended (browser autoplay policy)
    if (this.audioContext!.state === 'suspended') {
      console.log('[Vivid Audio] Resuming suspended audio context')
      await this.audioContext!.resume()
    }

    try {
      console.log('[Vivid Audio] Enqueue PCM16 buffer, byteLength:', pcm16Buffer.byteLength)
      // Convert PCM16 to float32
      const float32 = this.pcm16ToFloat32(pcm16Buffer)

      // Create audio buffer
      const audioBuffer = this.audioContext!.createBuffer(
        1, // mono
        float32.length,
        this.config.sampleRate!
      )
      audioBuffer.copyToChannel(new Float32Array(float32), 0)

      // Add to queue and play
      this.audioQueue.push(audioBuffer)
      this.playNext()
    } catch (error) {
      console.error('[Vivid Audio] Error enqueueing audio:', error)
    }
  }

  /**
   * Play the next audio chunk in the queue
   */
  private playNext(): void {
    if (!this.audioContext || this.audioQueue.length === 0) return

    // Start playback notification
    if (!this.isPlaying) {
      this.isPlaying = true
      this.nextStartTime = this.audioContext.currentTime
      this.config.onPlaybackStart?.()
    }

    while (this.audioQueue.length > 0) {
      const buffer = this.audioQueue.shift()!
      const source = this.audioContext.createBufferSource()
      source.buffer = buffer
      source.connect(this.audioContext.destination)

      // Schedule this chunk
      const startTime = Math.max(this.nextStartTime, this.audioContext.currentTime)
      source.start(startTime)
      this.nextStartTime = startTime + buffer.duration

      // Track when playback ends
      source.onended = () => {
        if (this.audioQueue.length === 0 && this.audioContext) {
          // Small delay to check if more audio is coming
          setTimeout(() => {
            if (this.audioQueue.length === 0) {
              this.isPlaying = false
              this.config.onPlaybackEnd?.()
            }
          }, 100)
        }
      }

      this.currentSource = source
    }
  }

  /**
   * Stop all playback and clear the queue
   */
  stop(): void {
    this.audioQueue = []
    
    if (this.currentSource) {
      try {
        this.currentSource.stop()
      } catch {
        // Ignore if already stopped
      }
      this.currentSource = null
    }

    this.isPlaying = false
    this.nextStartTime = 0
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.stop()
    
    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
    }
  }

  /**
   * Check if currently playing
   */
  isActive(): boolean {
    return this.isPlaying
  }

  /**
   * Convert PCM16 buffer to float32 array
   */
  private pcm16ToFloat32(buffer: ArrayBuffer): Float32Array {
    const int16 = new Int16Array(buffer)
    const float32 = new Float32Array(int16.length)
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / (int16[i] < 0 ? 0x8000 : 0x7fff)
    }
    return float32
  }
}

// ============================================================================
// Audio Level Analyzer (for visualization)
// ============================================================================

/**
 * Analyzes audio levels for visualization
 */
export class AudioLevelAnalyzer {
  private analyser: AnalyserNode | null = null
  private dataArray: Uint8Array | null = null

  /**
   * Connect to an audio context and source
   */
  connect(audioContext: AudioContext, source: AudioNode): void {
    this.analyser = audioContext.createAnalyser()
    this.analyser.fftSize = 256
    this.dataArray = new Uint8Array(this.analyser.frequencyBinCount)
    source.connect(this.analyser)
  }

  /**
   * Get the current audio level (0-1)
   */
  getLevel(): number {
    if (!this.analyser || !this.dataArray) return 0

    this.analyser.getByteFrequencyData(new Uint8Array(this.dataArray))
    
    // Calculate average level
    let sum = 0
    for (let i = 0; i < this.dataArray.length; i++) {
      sum += this.dataArray[i]
    }
    return sum / (this.dataArray.length * 255)
  }

  /**
   * Disconnect and clean up
   */
  disconnect(): void {
    if (this.analyser) {
      this.analyser.disconnect()
      this.analyser = null
    }
    this.dataArray = null
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if the browser supports audio capture
 */
export function isAudioCaptureSupported(): boolean {
  return !!(
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof window !== 'undefined' &&
    typeof window.AudioContext !== 'undefined'
  )
}

/**
 * Request microphone permission
 */
export async function requestMicrophonePermission(): Promise<PermissionState> {
  try {
    // Try to query permission status
    if (navigator.permissions) {
      const result = await navigator.permissions.query({ name: 'microphone' as PermissionName })
      return result.state
    }
    // Fallback: try to get user media
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((track) => track.stop())
    return 'granted'
  } catch {
    return 'denied'
  }
}
