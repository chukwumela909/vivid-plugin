/**
 * Vivid Voice Agent SDK
 * 
 * AI Voice Agent for Next.js applications
 * Created by Worldstreet | Lead Engineer: Greg Osimiri
 * 
 * @packageDocumentation
 */

// ============================================================================
// Provider & Hooks
// ============================================================================

export { VividProvider, useVivid, useVividOptional } from './provider'
export type { VividProviderProps } from './provider'

// ============================================================================
// Components
// ============================================================================

export { VividWidget, VividButton, VividTranscript } from './widget'
export type { VividButtonProps, VividTranscriptProps } from './widget'

// ============================================================================
// Function Registration
// ============================================================================

export {
  createVividFunction,
  FunctionRegistry,
  functionToOpenAITool,
  executeFunction,
  // Parameter helpers
  stringParam,
  numberParam,
  booleanParam,
  enumParam,
  buildParameters,
} from './functions'

// ============================================================================
// System Prompt
// ============================================================================

export {
  VIVID_BASE_PROMPT,
  VIVID_TEST_PROMPT,
  buildSystemPrompt,
  generateFunctionInstructions,
} from './prompt'

// ============================================================================
// Audio Utilities
// ============================================================================

export {
  AudioCapture,
  AudioPlayback,
  AudioLevelAnalyzer,
  isAudioCaptureSupported,
  requestMicrophonePermission,
} from './audio'

// ============================================================================
// Persistence
// ============================================================================

export {
  ConversationStore,
  generateTurnId,
  createUserTurn,
  createAssistantTurn,
  formatConversationForContext,
} from './persistence'

// ============================================================================
// Types
// ============================================================================

export type {
  // Config types
  VividConfig,
  VoiceFunctionConfig,
  PlatformContextGenerator,
  VividUser,
  
  // State types
  VividAgentState,
  UseVividReturn,
  VividContextValue,
  
  // Conversation types
  ConversationTurn,
  FunctionCallRecord,
  PersistedConversation,
  
  // Widget types
  VividWidgetProps,
  VividWidgetClassNames,
  WidgetPosition,
  
  // Schema types
  JSONSchema,
  JSONSchemaProperty,
  OpenAIFunctionDefinition,
  
  // Realtime API types
  RealtimeSessionConfig,
  RealtimeEvent,
} from './types'
