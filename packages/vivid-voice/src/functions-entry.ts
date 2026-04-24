/**
 * Vivid Voice Agent - Function Utilities Entry
 *
 * Import from '@worldstreet/vivid-voice/functions'
 */

export {
  createVividFunction,
  FunctionRegistry,
  functionToOpenAITool,
  executeFunction,
  stringParam,
  numberParam,
  booleanParam,
  enumParam,
  buildParameters,
} from './functions'

export type {
  VoiceFunctionConfig,
  JSONSchema,
  JSONSchemaProperty,
  OpenAIFunctionDefinition,
} from './types'
