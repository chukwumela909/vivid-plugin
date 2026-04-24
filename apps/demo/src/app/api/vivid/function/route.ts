/**
 * Vivid Function Execution Endpoint
 * 
 * Executes server-side functions called by the voice agent
 */

import { createFunctionHandler } from '@worldstreet/vivid-voice/server'
import { serverFunctions } from '@/lib/vivid-functions'

export const POST = createFunctionHandler({
  functions: serverFunctions,
})
