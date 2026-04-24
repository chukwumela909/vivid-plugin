'use client'

import { useVivid } from "@worldstreet/vivid-voice"

export default function Home() {
  const { state, conversation, isConnected } = useVivid()

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <header className="border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
                Vivid
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Voice Agent SDK by Worldstreet
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  isConnected ? 'bg-green-500' : 'bg-gray-300'
                }`}
              />
              <span className="text-sm text-gray-600 dark:text-gray-300">
                {state === 'idle' ? 'Ready' : state}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        {/* Hero Section */}
        <section className="text-center mb-16">
          <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            AI Voice Agent for Next.js
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto">
            Click the purple button in the bottom right corner to start a voice conversation with Vivid.
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 text-sm">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-violet-500"></span>
            </span>
            Voice Activated
          </div>
        </section>

        {/* Features Grid */}
        <section className="grid md:grid-cols-3 gap-6 mb-16">
          <div className="p-6 rounded-2xl bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="w-12 h-12 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              Voice Activated
            </h3>
            <p className="text-gray-600 dark:text-gray-300">
              Uses OpenAI Realtime API for low-latency voice conversations with automatic speech detection.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="w-12 h-12 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              Function Calling
            </h3>
            <p className="text-gray-600 dark:text-gray-300">
              Register custom functions that the AI can call - both client-side and server-side.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="w-12 h-12 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              Fully Customizable
            </h3>
            <p className="text-gray-600 dark:text-gray-300">
              Style with Tailwind CSS, customize the system prompt, and integrate with your existing auth.
            </p>
          </div>
        </section>

        {/* Try It Section */}
        <section className="rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 p-8 text-white text-center">
          <h3 className="text-2xl font-bold mb-4">Try These Voice Commands</h3>
          <div className="grid md:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
            <div className="bg-white/10 rounded-lg p-4">
              <p className="font-medium">&quot;What time is it?&quot;</p>
              <p className="text-sm opacity-80">Calls getCurrentTime function</p>
            </div>
            <div className="bg-white/10 rounded-lg p-4">
              <p className="font-medium">&quot;Search for headphones&quot;</p>
              <p className="text-sm opacity-80">Calls searchProducts function</p>
            </div>
            <div className="bg-white/10 rounded-lg p-4">
              <p className="font-medium">&quot;Get my profile&quot;</p>
              <p className="text-sm opacity-80">Calls getUserProfile function</p>
            </div>
            <div className="bg-white/10 rounded-lg p-4">
              <p className="font-medium">&quot;Calculate total for $100&quot;</p>
              <p className="text-sm opacity-80">Calls calculateTotal function</p>
            </div>
          </div>
        </section>

        {/* Conversation History */}
        {conversation.length > 0 && (
          <section className="mt-12">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Conversation History
            </h3>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {conversation.map((turn) => (
                <div
                  key={turn.id}
                  className={`p-4 rounded-lg ${
                    turn.role === 'user'
                      ? 'bg-violet-100 dark:bg-violet-900/30 ml-12'
                      : 'bg-gray-100 dark:bg-gray-800 mr-12'
                  }`}
                >
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                    {turn.role === 'user' ? 'You' : 'Vivid'}
                  </p>
                  <p className="text-gray-900 dark:text-white">{turn.content}</p>
                  {turn.functionCalls && turn.functionCalls.length > 0 && (
                    <div className="mt-2 text-xs text-gray-500">
                      Functions called: {turn.functionCalls.map(fc => fc.name).join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-200 dark:border-gray-700 mt-auto">
        <div className="max-w-6xl mx-auto px-6 py-8 text-center text-gray-500 dark:text-gray-400">
          <p>
            Built by{' '}
            <span className="font-semibold text-gray-900 dark:text-white">
              Worldstreet
            </span>{' '}
            | Lead Engineer: Greg Osimiri
          </p>
        </div>
      </footer>
    </main>
  )
}
