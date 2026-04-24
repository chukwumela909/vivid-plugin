/**
 * Function Registration System
 * 
 * Utilities for creating and managing voice-callable functions
 */

import type {
  VoiceFunctionConfig,
  OpenAIFunctionDefinition,
  JSONSchema,
  JSONSchemaProperty,
} from './types'

/**
 * Create a type-safe voice function configuration
 * 
 * @example
 * ```ts
 * const searchProducts = createVividFunction({
 *   name: 'searchProducts',
 *   description: 'Search for products in the catalog',
 *   parameters: {
 *     type: 'object',
 *     properties: {
 *       query: { type: 'string', description: 'Search query' },
 *       limit: { type: 'number', description: 'Max results' },
 *     },
 *     required: ['query'],
 *   },
 *   handler: async ({ query, limit }) => {
 *     // Your implementation
 *     return results
 *   },
 * })
 * ```
 */
export function createVividFunction<
  TParams extends Record<string, unknown> = Record<string, unknown>,
  TResult = unknown,
>(config: VoiceFunctionConfig<TParams, TResult>): VoiceFunctionConfig<TParams, TResult> {
  // Validate function name (OpenAI requirements)
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(config.name)) {
    throw new Error(
      `Invalid function name "${config.name}". Must start with a letter or underscore and contain only alphanumeric characters and underscores.`
    )
  }

  // Validate description is present
  if (!config.description || config.description.trim().length === 0) {
    throw new Error(`Function "${config.name}" must have a description.`)
  }

  // Set default execution context
  return {
    ...config,
    executionContext: config.executionContext ?? 'client',
  }
}

/**
 * Function registry for managing registered functions
 */
export class FunctionRegistry {
  private functions: Map<string, VoiceFunctionConfig> = new Map()

  /**
   * Register a function
   */
  register(config: VoiceFunctionConfig): void {
    if (this.functions.has(config.name)) {
      console.warn(`[Vivid] Function "${config.name}" is already registered. Overwriting.`)
    }
    this.functions.set(config.name, config)
  }

  /**
   * Register multiple functions at once
   */
  registerAll(configs: VoiceFunctionConfig[]): void {
    for (const config of configs) {
      this.register(config)
    }
  }

  /**
   * Unregister a function by name
   */
  unregister(name: string): boolean {
    return this.functions.delete(name)
  }

  /**
   * Get a function by name
   */
  get(name: string): VoiceFunctionConfig | undefined {
    return this.functions.get(name)
  }

  /**
   * Check if a function is registered
   */
  has(name: string): boolean {
    return this.functions.has(name)
  }

  /**
   * Get all registered functions
   */
  getAll(): VoiceFunctionConfig[] {
    return Array.from(this.functions.values())
  }

  /**
   * Get all client-side functions
   */
  getClientFunctions(): VoiceFunctionConfig[] {
    return this.getAll().filter((fn) => fn.executionContext === 'client')
  }

  /**
   * Get all server-side functions
   */
  getServerFunctions(): VoiceFunctionConfig[] {
    return this.getAll().filter((fn) => fn.executionContext === 'server')
  }

  /**
   * Convert all registered functions to OpenAI tool definitions
   */
  toOpenAITools(): OpenAIFunctionDefinition[] {
    return this.getAll().map(functionToOpenAITool)
  }

  /**
   * Clear all registered functions
   */
  clear(): void {
    this.functions.clear()
  }

  /**
   * Get the count of registered functions
   */
  get size(): number {
    return this.functions.size
  }
}

/**
 * Convert a VoiceFunctionConfig to OpenAI function definition
 */
export function functionToOpenAITool(config: VoiceFunctionConfig): OpenAIFunctionDefinition {
  return {
    name: config.name,
    description: config.description,
    parameters: config.parameters,
  }
}

/**
 * Execute a function from the registry
 * Handles both sync and async functions
 */
export async function executeFunction(
  registry: FunctionRegistry,
  name: string,
  args: Record<string, unknown>
): Promise<{
  success: boolean
  result?: unknown
  error?: string
  executionTime: number
}> {
  const startTime = performance.now()
  
  const fn = registry.get(name)
  if (!fn) {
    return {
      success: false,
      error: `Function "${name}" not found`,
      executionTime: performance.now() - startTime,
    }
  }

  try {
    const result = await fn.handler(args)
    return {
      success: true,
      result,
      executionTime: performance.now() - startTime,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
      executionTime: performance.now() - startTime,
    }
  }
}

/**
 * Helper to create a simple string parameter
 */
export function stringParam(description: string, required = true): JSONSchemaProperty & { _required?: boolean } {
  return { type: 'string', description, _required: required } as JSONSchemaProperty & { _required?: boolean }
}

/**
 * Helper to create a number parameter
 */
export function numberParam(description: string, required = false): JSONSchemaProperty & { _required?: boolean } {
  return { type: 'number', description, _required: required } as JSONSchemaProperty & { _required?: boolean }
}

/**
 * Helper to create a boolean parameter
 */
export function booleanParam(description: string, required = false): JSONSchemaProperty & { _required?: boolean } {
  return { type: 'boolean', description, _required: required } as JSONSchemaProperty & { _required?: boolean }
}

/**
 * Helper to create an enum parameter
 */
export function enumParam(description: string, options: string[], required = false): JSONSchemaProperty & { _required?: boolean } {
  return { type: 'string', description, enum: options, _required: required } as JSONSchemaProperty & { _required?: boolean }
}

/**
 * Helper to build parameters schema from param helpers
 */
export function buildParameters(
  params: Record<string, JSONSchemaProperty & { _required?: boolean }>
): JSONSchema {
  const properties: Record<string, JSONSchemaProperty> = {}
  const required: string[] = []

  for (const [key, param] of Object.entries(params)) {
    const { _required, ...prop } = param as JSONSchemaProperty & { _required?: boolean }
    properties[key] = prop
    if (_required) {
      required.push(key)
    }
  }

  return {
    type: 'object',
    properties,
    ...(required.length > 0 ? { required } : {}),
  }
}
