/**
 * Vivid Function Definitions
 * 
 * Define functions that the voice agent can call
 */

import { createVividFunction, buildParameters, stringParam, numberParam } from '@worldstreet/vivid-voice/functions'
import type { VoiceFunctionConfig } from '@worldstreet/vivid-voice/functions'

// ============================================================================
// Example Client-Side Functions
// ============================================================================

export const navigateToPage = createVividFunction({
  name: 'navigateToPage',
  description: 'Navigate to a different page in the application',
  parameters: buildParameters({
    path: stringParam('The URL path to navigate to (e.g., "/dashboard", "/settings")', true),
  }),
  handler: async ({ path }) => {
    if (typeof window !== 'undefined') {
      window.location.href = path as string
    }
    return { success: true, navigatedTo: path }
  },
  executionContext: 'client',
})

export const showAlert = createVividFunction({
  name: 'showAlert',
  description: 'Show an alert message to the user',
  parameters: buildParameters({
    message: stringParam('The message to display in the alert', true),
  }),
  handler: async ({ message }) => {
    if (typeof window !== 'undefined') {
      alert(message)
    }
    return { success: true }
  },
  executionContext: 'client',
})

export const getCurrentTime = createVividFunction({
  name: 'getCurrentTime',
  description: 'Get the current date and time',
  parameters: buildParameters({}),
  handler: async () => {
    const now = new Date()
    return {
      date: now.toLocaleDateString(),
      time: now.toLocaleTimeString(),
      timestamp: now.toISOString(),
    }
  },
  executionContext: 'client',
})

// ============================================================================
// Example Server-Side Functions
// ============================================================================

export const searchProducts = createVividFunction({
  name: 'searchProducts',
  description: 'Search for products in the catalog',
  parameters: buildParameters({
    query: stringParam('Search query to find products', true),
    limit: numberParam('Maximum number of results to return'),
  }),
  handler: async ({ query, limit = 5 }) => {
    // Simulated product search
    const mockProducts = [
      { id: '1', name: 'Wireless Headphones', price: 79.99 },
      { id: '2', name: 'USB-C Hub', price: 49.99 },
      { id: '3', name: 'Mechanical Keyboard', price: 129.99 },
      { id: '4', name: '4K Monitor', price: 399.99 },
      { id: '5', name: 'Webcam HD', price: 89.99 },
    ]
    
    const filtered = mockProducts
      .filter(p => p.name.toLowerCase().includes((query as string).toLowerCase()))
      .slice(0, limit as number)
    
    return {
      query,
      results: filtered,
      totalFound: filtered.length,
    }
  },
  executionContext: 'server',
})

export const getUserProfile = createVividFunction({
  name: 'getUserProfile',
  description: 'Get the current user profile information',
  parameters: buildParameters({}),
  handler: async () => {
    // Simulated user profile (would come from database in real app)
    return {
      id: 'user_123',
      name: 'John Doe',
      email: 'john@example.com',
      plan: 'Pro',
      createdAt: '2024-01-15',
    }
  },
  executionContext: 'server',
})

export const calculateTotal = createVividFunction({
  name: 'calculateTotal',
  description: 'Calculate the total price with tax',
  parameters: buildParameters({
    subtotal: numberParam('The subtotal amount before tax', true),
    taxRate: numberParam('Tax rate as a percentage (e.g., 8.5 for 8.5%)'),
  }),
  handler: async ({ subtotal, taxRate = 8.5 }) => {
    const tax = (subtotal as number) * ((taxRate as number) / 100)
    const total = (subtotal as number) + tax
    return {
      subtotal,
      taxRate: `${taxRate}%`,
      tax: tax.toFixed(2),
      total: total.toFixed(2),
    }
  },
  executionContext: 'server',
})

// ============================================================================
// Export Collections
// ============================================================================

/** All functions for client-side (used in VividProvider) */
export const clientFunctions: VoiceFunctionConfig[] = [
  navigateToPage,
  showAlert,
  getCurrentTime,
]

/** Server-side functions (used in API route) */
export const serverFunctions: VoiceFunctionConfig[] = [
  searchProducts,
  getUserProfile,
  calculateTotal,
]

/** All functions combined */
export const allFunctions: VoiceFunctionConfig[] = [
  ...clientFunctions,
  ...serverFunctions,
]
