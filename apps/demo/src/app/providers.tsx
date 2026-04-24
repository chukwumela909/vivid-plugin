'use client'

/**
 * App Providers
 * 
 * Wraps the application with necessary context providers
 */

import { VividProvider, VividWidget } from '@worldstreet/vivid-voice'
import { allFunctions } from '@/lib/vivid-functions'
import { usePathname } from 'next/navigation'

interface ProvidersProps {
  children: unknown
}

export function Providers({ children }: ProvidersProps) {
  const pathname = usePathname()

  return (
    <VividProvider
      pathname={pathname}
      voice="alloy"
      persistConversation={true}
      classNames={{
        container: 'fixed top-4 right-4 z-[2147483647] flex flex-col items-end gap-3 pointer-events-auto',
        button: 'rounded-full bg-yellow-400 text-black border-4 border-black shadow-[0_0_0_4px_rgba(255,255,255,0.95),0_0_30px_rgba(255,221,0,0.95)] hover:scale-110 transition-all duration-200 flex items-center justify-center animate-bounce',
        buttonActive: 'bg-red-500 text-white border-black animate-pulse',
        transcript: 'bg-white text-black border-2 border-black rounded-xl shadow-2xl p-4 max-w-sm',
      }}
      functions={allFunctions}
      platformContext={(user, currentPath) => `
You are on the Vivid Demo App, a demonstration of the Vivid Voice Agent SDK.

Current page: ${currentPath}

This demo showcases how developers can integrate Vivid into their Next.js applications.
The user can ask you to:
- Navigate to different pages
- Search for products
- Get user profile information
- Calculate totals with tax
- Show alerts
- Get the current time

Be helpful and demonstrate the capabilities of the voice agent.
Keep responses brief since users are listening.
      `}
    >
      {children as any}
      <VividWidget showTranscript={true} size="lg" />
    </VividProvider>
  )
}
