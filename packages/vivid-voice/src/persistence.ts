/**
 * Conversation Persistence
 * 
 * Handles storing and retrieving conversation history from localStorage
 */

import type { ConversationTurn, PersistedConversation } from './types'

const STORAGE_KEY = 'vivid_conversation'
const STORAGE_VERSION = 1

interface StorageData {
  version: number
  conversation: PersistedConversation
}

/**
 * Conversation persistence manager
 */
export class ConversationStore {
  private maxHistory: number
  private storageKey: string

  constructor(options: { maxHistory?: number; namespace?: string } = {}) {
    this.maxHistory = options.maxHistory ?? 50
    this.storageKey = options.namespace 
      ? `${STORAGE_KEY}_${options.namespace}`
      : STORAGE_KEY
  }

  /**
   * Save conversation to localStorage
   */
  save(turns: ConversationTurn[]): void {
    if (typeof window === 'undefined') return

    try {
      // Trim to max history
      const trimmedTurns = turns.slice(-this.maxHistory)

      const data: StorageData = {
        version: STORAGE_VERSION,
        conversation: {
          sessionId: this.getOrCreateSessionId(),
          turns: trimmedTurns,
          lastUpdated: Date.now(),
        },
      }

      localStorage.setItem(this.storageKey, JSON.stringify(data))
    } catch (error) {
      console.warn('[Vivid] Failed to save conversation:', error)
    }
  }

  /**
   * Load conversation from localStorage
   */
  load(): ConversationTurn[] {
    if (typeof window === 'undefined') return []

    try {
      const raw = localStorage.getItem(this.storageKey)
      if (!raw) return []

      const data: StorageData = JSON.parse(raw)

      // Version check for future migrations
      if (data.version !== STORAGE_VERSION) {
        console.log('[Vivid] Clearing outdated conversation storage')
        this.clear()
        return []
      }

      return data.conversation.turns
    } catch (error) {
      console.warn('[Vivid] Failed to load conversation:', error)
      return []
    }
  }

  /**
   * Add a single turn to the conversation
   */
  addTurn(turn: ConversationTurn): void {
    const turns = this.load()
    turns.push(turn)
    this.save(turns)
  }

  /**
   * Clear all stored conversation data
   */
  clear(): void {
    if (typeof window === 'undefined') return

    try {
      localStorage.removeItem(this.storageKey)
      localStorage.removeItem(`${this.storageKey}_session`)
    } catch (error) {
      console.warn('[Vivid] Failed to clear conversation:', error)
    }
  }

  /**
   * Get the current session ID or create a new one
   */
  private getOrCreateSessionId(): string {
    const sessionKey = `${this.storageKey}_session`
    let sessionId = localStorage.getItem(sessionKey)

    if (!sessionId) {
      sessionId = `vivid_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
      localStorage.setItem(sessionKey, sessionId)
    }

    return sessionId
  }

  /**
   * Get time since last conversation update
   */
  getTimeSinceLastUpdate(): number | null {
    if (typeof window === 'undefined') return null

    try {
      const raw = localStorage.getItem(this.storageKey)
      if (!raw) return null

      const data: StorageData = JSON.parse(raw)
      return Date.now() - data.conversation.lastUpdated
    } catch {
      return null
    }
  }

  /**
   * Check if there's an existing conversation
   */
  hasConversation(): boolean {
    return this.load().length > 0
  }
}

/**
 * Generate a unique ID for conversation turns
 */
export function generateTurnId(): string {
  return `turn_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

/**
 * Create a user turn
 */
export function createUserTurn(content: string): ConversationTurn {
  return {
    id: generateTurnId(),
    role: 'user',
    content,
    timestamp: Date.now(),
  }
}

/**
 * Create an assistant turn
 */
export function createAssistantTurn(
  content: string,
  functionCalls?: ConversationTurn['functionCalls']
): ConversationTurn {
  return {
    id: generateTurnId(),
    role: 'assistant',
    content,
    timestamp: Date.now(),
    functionCalls,
  }
}

/**
 * Format conversation history for context window
 * Converts turns to a format suitable for the system prompt
 */
export function formatConversationForContext(
  turns: ConversationTurn[],
  maxTurns = 10
): string {
  const recentTurns = turns.slice(-maxTurns)
  
  if (recentTurns.length === 0) return ''

  const formatted = recentTurns
    .map((turn) => {
      const role = turn.role === 'user' ? 'User' : 'Vivid'
      let text = `${role}: ${turn.content}`
      
      if (turn.functionCalls && turn.functionCalls.length > 0) {
        const fnSummary = turn.functionCalls
          .map((fc) => `[Called ${fc.name}]`)
          .join(' ')
        text += ` ${fnSummary}`
      }
      
      return text
    })
    .join('\n')

  return `\n\n## Recent Conversation History\n${formatted}`
}
