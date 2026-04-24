/**
 * Vivid Voice Agent - Server Utilities
 * 
 * Helpers for creating API routes in Next.js applications
 * Import from '@worldstreet/vivid-voice/server'
 */

import type { VoiceFunctionConfig } from './types'

// ============================================================================
// Types
// ============================================================================

export interface TokenRequestBody {
  userId?: string
}

export interface TokenResponse {
  token: string
}

export interface FunctionRequestBody {
  name: string
  args: Record<string, unknown>
}

export interface FunctionResponse {
  success: boolean
  result?: unknown
  error?: string
}

export interface VividServerConfig {
  /**
   * OpenAI API key - read from environment by default
   */
  openAIApiKey?: string
  /**
   * Validate request before generating token
   * Return false to reject the request
   */
  validateRequest?: (request: Request) => Promise<boolean> | boolean
  /**
   * Server-side functions that can be called via the bridge
   */
  functions?: VoiceFunctionConfig[]
}

// ============================================================================
// Token Endpoint Handler
// ============================================================================

/**
 * Create a token endpoint handler for Next.js App Router
 * 
 * @example
 * ```ts
 * // app/api/vivid/token/route.ts
 * import { createTokenHandler } from '@worldstreet/vivid-voice/server'
 * 
 * export const POST = createTokenHandler({
 *   openAIApiKey: process.env.OPENAI_API_KEY,
 * })
 * ```
 */
export function createTokenHandler(config: VividServerConfig = {}) {
  return async function handler(request: Request): Promise<Response> {
    try {
      // Validate request if validator provided
      if (config.validateRequest) {
        const isValid = await config.validateRequest(request)
        if (!isValid) {
          return new Response(
            JSON.stringify({ error: 'Unauthorized' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          )
        }
      }

      const apiKey = config.openAIApiKey || process.env.OPENAI_API_KEY

      if (!apiKey) {
        console.error('[Vivid Server] OPENAI_API_KEY not configured')
        return new Response(
          JSON.stringify({ error: 'Server configuration error' }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        )
      }

      // Generate ephemeral session token from OpenAI
      // In production, you'd use OpenAI's session token API
      // For now, we pass the API key (should be replaced with ephemeral tokens)
      const response: TokenResponse = {
        token: apiKey,
      }

      return new Response(JSON.stringify(response), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('[Vivid Server] Token generation error:', error)
      return new Response(
        JSON.stringify({ error: 'Failed to generate token' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }
  }
}

// ============================================================================
// Function Execution Endpoint Handler
// ============================================================================

/**
 * Create a function execution endpoint handler for Next.js App Router
 * 
 * @example
 * ```ts
 * // app/api/vivid/function/route.ts
 * import { createFunctionHandler } from '@worldstreet/vivid-voice/server'
 * import { serverFunctions } from '@/lib/vivid-functions'
 * 
 * export const POST = createFunctionHandler({
 *   functions: serverFunctions,
 * })
 * ```
 */
export function createFunctionHandler(config: VividServerConfig = {}) {
  const functionMap = new Map(
    (config.functions ?? []).map((fn) => [fn.name, fn])
  )

  return async function handler(request: Request): Promise<Response> {
    try {
      // Validate request if validator provided
      if (config.validateRequest) {
        const isValid = await config.validateRequest(request)
        if (!isValid) {
          return new Response(
            JSON.stringify({ success: false, error: 'Unauthorized' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          )
        }
      }

      const body: FunctionRequestBody = await request.json()
      const { name, args } = body

      if (!name) {
        return new Response(
          JSON.stringify({ success: false, error: 'Function name required' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      }

      const fn = functionMap.get(name)

      if (!fn) {
        return new Response(
          JSON.stringify({ success: false, error: `Function "${name}" not found` }),
          { status: 404, headers: { 'Content-Type': 'application/json' } }
        )
      }

      // Execute the function
      const result = await fn.handler(args)

      const response: FunctionResponse = {
        success: true,
        result,
      }

      return new Response(JSON.stringify(response), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch (error) {
      console.error('[Vivid Server] Function execution error:', error)
      
      const response: FunctionResponse = {
        success: false,
        error: error instanceof Error ? error.message : 'Function execution failed',
      }

      return new Response(JSON.stringify(response), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }
}

// ============================================================================
// Clerk Integration Helpers
// ============================================================================

/**
 * Create a request validator that checks Clerk authentication
 * 
 * @example
 * ```ts
 * import { createClerkValidator } from '@worldstreet/vivid-voice/server'
 * import { auth } from '@clerk/nextjs/server'
 * 
 * export const POST = createTokenHandler({
 *   validateRequest: createClerkValidator(auth),
 * })
 * ```
 */
export function createClerkValidator(
  authFn: () => Promise<{ userId: string | null }> | { userId: string | null }
) {
  return async (): Promise<boolean> => {
    try {
      const { userId } = await authFn()
      return userId !== null
    } catch {
      return false
    }
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Extract user ID from Clerk JWT in request headers
 */
export async function extractClerkUserId(_request: Request): Promise<string | null> {
  // The actual implementation would decode the Clerk session JWT
  // For now, we rely on the auth() function from Clerk
  return null
}

/**
 * Create headers for CORS
 */
export function createCorsHeaders(origin = '*'): HeadersInit {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  }
}

/**
 * Handle CORS preflight requests
 */
export function handleCorsOptions(): Response {
  return new Response(null, {
    status: 204,
    headers: createCorsHeaders(),
  })
}
