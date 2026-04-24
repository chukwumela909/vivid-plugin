# Vivid Voice Agent SDK

**AI Voice Agent for Next.js applications**

Created by **Worldstreet** | Lead Engineer: **Greg Osimiri**

---

## Overview

Vivid is a voice agentic AI SDK that enables natural voice interactions in Next.js applications. Users can speak to the AI agent, which can call developer-defined functions and respond with voice.

### Features

- 🎤 **Voice-to-Voice**: Uses OpenAI Realtime API for low-latency conversations
- 🔧 **Function Calling**: Register client-side and server-side functions the AI can invoke
- 🔐 **Clerk Integration**: Optional authentication with Clerk
- 💾 **Conversation Persistence**: Stores history in localStorage
- 🎨 **Customizable UI**: Style with Tailwind CSS classes
- 📱 **Floating Widget**: Always-accessible voice button

---

## Installation

```bash
npm install @worldstreet/vivid-voice
```

---

## Quick Start

### 1. Set up environment variables

```env
OPENAI_API_KEY=sk-your-openai-api-key
```

### 2. Create API routes

```ts
// app/api/vivid/token/route.ts
import { createTokenHandler } from '@worldstreet/vivid-voice/server'

export const POST = createTokenHandler({
  openAIApiKey: process.env.OPENAI_API_KEY,
})
```

```ts
// app/api/vivid/function/route.ts
import { createFunctionHandler } from '@worldstreet/vivid-voice/server'
import { serverFunctions } from '@/lib/vivid-functions'

export const POST = createFunctionHandler({
  functions: serverFunctions,
})
```

### 3. Define your functions

```ts
// lib/vivid-functions.ts
import { createVividFunction, buildParameters, stringParam } from '@worldstreet/vivid-voice'

export const searchProducts = createVividFunction({
  name: 'searchProducts',
  description: 'Search for products in the catalog',
  parameters: buildParameters({
    query: stringParam('Search query', true),
  }),
  handler: async ({ query }) => {
    const results = await db.products.search(query)
    return { results }
  },
  executionContext: 'server',
})

export const serverFunctions = [searchProducts]
```

### 4. Wrap your app with VividProvider

```tsx
// app/providers.tsx
'use client'

import { VividProvider } from '@worldstreet/vivid-voice'
import { usePathname } from 'next/navigation'

export function Providers({ children }) {
  const pathname = usePathname()

  return (
    <VividProvider
      pathname={pathname}
      functions={[/* your functions */]}
      platformContext={(user, path) => `
        You are on MyApp. Current page: ${path}
        Help users navigate and use the application.
      `}
    >
      {children}
    </VividProvider>
  )
}
```

### 5. Add the widget to your layout

```tsx
// app/layout.tsx
import { VividWidget } from '@worldstreet/vivid-voice'
import { Providers } from './providers'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <Providers>
          {children}
          <VividWidget showTranscript={true} size="lg" />
        </Providers>
      </body>
    </html>
  )
}
```

---

## API Reference

### VividProvider Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `functions` | `VoiceFunctionConfig[]` | `[]` | Functions the AI can call |
| `platformContext` | `(user, pathname) => string` | - | Dynamic context for the AI |
| `requireAuth` | `boolean` | `false` | Require Clerk authentication |
| `voice` | `string` | `'alloy'` | Voice for AI responses |
| `persistConversation` | `boolean` | `true` | Save history to localStorage |
| `user` | `VividUser` | `null` | Current user (from Clerk) |
| `isSignedIn` | `boolean` | `true` | Auth state (from Clerk) |
| `pathname` | `string` | `'/'` | Current route |

### VividWidget Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showTranscript` | `boolean` | `true` | Show conversation bubble |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Button size |
| `position` | `object` | Bottom right | Custom positioning |
| `classNames` | `object` | - | Custom Tailwind classes |

### useVivid Hook

```ts
const {
  state,           // 'idle' | 'connecting' | 'ready' | 'listening' | 'speaking' | 'error'
  isConnected,     // Boolean
  isListening,     // Boolean
  isSpeaking,      // Boolean
  conversation,    // ConversationTurn[]
  lastTranscript,  // string | null
  error,           // Error | null
  startSession,    // () => Promise<void>
  endSession,      // () => void
  clearHistory,    // () => void
} = useVivid()
```

### createVividFunction

```ts
const myFunction = createVividFunction({
  name: 'functionName',
  description: 'What this function does',
  parameters: buildParameters({
    param1: stringParam('Description', required),
    param2: numberParam('Description'),
  }),
  handler: async (params) => {
    // Your implementation
    return result
  },
  executionContext: 'client' | 'server',
})
```

---

## Clerk Integration

```tsx
// app/providers.tsx
'use client'

import { VividProvider } from '@worldstreet/vivid-voice'
import { useUser, useAuth } from '@clerk/nextjs'
import { usePathname } from 'next/navigation'

export function Providers({ children }) {
  const { user } = useUser()
  const { isSignedIn } = useAuth()
  const pathname = usePathname()

  return (
    <VividProvider
      requireAuth={true}
      user={user}
      isSignedIn={isSignedIn}
      pathname={pathname}
      onAuthRequired={() => {
        // Redirect to sign-in
        window.location.href = '/sign-in'
      }}
      platformContext={(user) => `
        User: ${user?.firstName || 'Guest'}
        ...
      `}
    >
      {children}
    </VividProvider>
  )
}
```

---

## Custom Styling

```tsx
<VividWidget
  classNames={{
    container: 'fixed bottom-8 right-8',
    button: 'bg-blue-500 hover:bg-blue-600',
    buttonActive: 'bg-red-500 animate-pulse',
    transcript: 'bg-white shadow-xl rounded-xl',
  }}
/>
```

---

## System Prompt Architecture

Vivid uses a layered prompt system:

1. **Base Prompt** (built-in): Defines Vivid's core identity and behavior
2. **Platform Context** (developer-provided): App-specific instructions
3. **User Context** (automatic): Current user info from Clerk
4. **Conversation History** (automatic): Recent conversation for continuity

---

## License

MIT © Worldstreet
