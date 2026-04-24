/**
 * Vivid Token Endpoint
 * 
 * Generates session tokens for the OpenAI Realtime API
 */

import { createTokenHandler } from '@worldstreet/vivid-voice/server'

export const POST = createTokenHandler({
  openAIApiKey: process.env.OPENAI_API_KEY,
  // Add Clerk validation here if needed:
  // validateRequest: createClerkValidator(auth),
})
