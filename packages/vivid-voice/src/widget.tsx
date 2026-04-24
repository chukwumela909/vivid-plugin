'use client'

/**
 * Vivid Voice Widget
 * 
 * Floating button component for voice interaction
 */

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useVivid } from './provider'
import type { VividWidgetProps, VividAgentState } from './types'

// ============================================================================
// Default Styles (Tailwind classes)
// ============================================================================

const defaultClassNames = {
  container: 'fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3',
  button: 'rounded-full bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg hover:shadow-xl transition-all duration-200 flex items-center justify-center',
  buttonActive: 'from-red-500 to-rose-600 animate-pulse',
  transcript: 'bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-2xl shadow-xl p-4 max-w-sm text-sm border border-gray-200 dark:border-gray-700',
  status: 'text-xs text-gray-500 dark:text-gray-400 mt-1',
  visualizer: 'flex items-center gap-0.5',
}

const sizeClasses = {
  sm: 'w-12 h-12',
  md: 'w-14 h-14',
  lg: 'w-16 h-16',
}

// ============================================================================
// Icons
// ============================================================================

function MicrophoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  )
}

function StopIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  )
}

function SpinnerIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  )
}

function WaveformIcon({ className, animate }: { className?: string; animate?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <rect x="4" y="10" width="2" height="4" rx="1" className={animate ? 'animate-pulse' : ''} />
      <rect x="8" y="7" width="2" height="10" rx="1" className={animate ? 'animate-pulse delay-75' : ''} />
      <rect x="12" y="4" width="2" height="16" rx="1" className={animate ? 'animate-pulse delay-100' : ''} />
      <rect x="16" y="7" width="2" height="10" rx="1" className={animate ? 'animate-pulse delay-150' : ''} />
      <rect x="20" y="10" width="2" height="4" rx="1" className={animate ? 'animate-pulse delay-200' : ''} />
    </svg>
  )
}

// ============================================================================
// Audio Visualizer Component
// ============================================================================

interface AudioVisualizerProps {
  isActive: boolean
  className?: string
}

function AudioVisualizer({ isActive, className }: AudioVisualizerProps) {
  const bars = 5
  
  return (
    <div className={`flex items-center gap-0.5 h-6 ${className ?? ''}`}>
      {Array.from({ length: bars }).map((_, i) => (
        <div
          key={i}
          className={`w-1 bg-current rounded-full transition-all duration-150 ${
            isActive ? 'animate-pulse' : ''
          }`}
          style={{
            height: isActive ? `${Math.random() * 100}%` : '20%',
            animationDelay: `${i * 50}ms`,
          }}
        />
      ))}
    </div>
  )
}

// ============================================================================
// Status Text Helper
// ============================================================================

function getStatusText(state: VividAgentState): string {
  switch (state) {
    case 'idle':
      return 'Click to start'
    case 'connecting':
      return 'Connecting...'
    case 'ready':
      return 'Listening...'
    case 'listening':
      return 'Hearing you...'
    case 'processing':
      return 'Thinking...'
    case 'speaking':
      return 'Speaking...'
    case 'error':
      return 'Error occurred'
    default:
      return ''
  }
}

// ============================================================================
// Main Widget Component
// ============================================================================

export function VividWidget({
  position,
  showTranscript = true,
  classNames: customClassNames,
  size = 'md',
}: VividWidgetProps) {
  const {
    state,
    isConnected,
    lastTranscript,
    error,
    startSession,
    endSession,
    config,
  } = useVivid()

  const [isExpanded, setIsExpanded] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Merge class names
  const cn = {
    ...defaultClassNames,
    ...config.classNames,
    ...customClassNames,
  }

  // Handle button click
  const handleClick = useCallback(async () => {
    if (isConnected) {
      endSession()
      setIsExpanded(false)
    } else {
      setIsExpanded(true)
      await startSession()
    }
  }, [isConnected, startSession, endSession])

  // Auto-collapse on idle after speaking
  useEffect(() => {
    if (state === 'ready' && isExpanded) {
      const timeout = setTimeout(() => {
        // Keep expanded if there's recent activity
      }, 3000)
      return () => clearTimeout(timeout)
    }
  }, [state, isExpanded])

  // Position styles
  const positionStyle: React.CSSProperties = position
    ? {
        position: 'fixed',
        bottom: position.bottom,
        right: position.right,
        left: position.left,
        top: position.top,
      }
    : {}

  // Button state classes
  const isActive = state === 'listening' || state === 'speaking'
  const buttonClasses = `${cn.button} ${sizeClasses[size]} ${isActive ? cn.buttonActive : ''}`

  // Render icon based on state
  const renderIcon = () => {
    const iconSize = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6 h-6'
    
    switch (state) {
      case 'connecting':
        return <SpinnerIcon className={`${iconSize} animate-spin`} />
      case 'listening':
        return <WaveformIcon className={iconSize} animate />
      case 'speaking':
        return <WaveformIcon className={iconSize} animate />
      case 'processing':
        return <SpinnerIcon className={`${iconSize} animate-spin`} />
      default:
        return isConnected ? (
          <StopIcon className={iconSize} />
        ) : (
          <MicrophoneIcon className={iconSize} />
        )
    }
  }

  return (
    <div className={cn.container} style={positionStyle}>
      {/* Transcript bubble */}
      {showTranscript && isExpanded && (lastTranscript || error) && (
        <div className={cn.transcript}>
          {error ? (
            <p className="text-red-500">{error.message}</p>
          ) : lastTranscript ? (
            <p>{lastTranscript}</p>
          ) : null}
          <p className={cn.status}>{getStatusText(state)}</p>
        </div>
      )}

      {/* Status indicator (when not showing transcript) */}
      {!showTranscript && isConnected && (
        <div className="text-xs text-gray-500 bg-white/80 dark:bg-gray-800/80 px-2 py-1 rounded-full">
          {getStatusText(state)}
        </div>
      )}

      {/* Main button */}
      <button
        ref={buttonRef}
        onClick={handleClick}
        disabled={state === 'connecting'}
        className={buttonClasses}
        aria-label={isConnected ? 'Stop Vivid' : 'Start Vivid'}
        title={isConnected ? 'Click to stop' : 'Click to start voice assistant'}
      >
        {renderIcon()}
      </button>
    </div>
  )
}

// ============================================================================
// Minimal Widget (just button, no UI)
// ============================================================================

export interface VividButtonProps {
  className?: string
  activeClassName?: string
  children?: React.ReactNode
  renderIcon?: (state: VividAgentState) => React.ReactNode
}

/**
 * Minimal button component for custom UI implementations
 */
export function VividButton({
  className,
  activeClassName,
  children,
  renderIcon,
}: VividButtonProps) {
  const { state, isConnected, startSession, endSession } = useVivid()

  const handleClick = useCallback(async () => {
    if (isConnected) {
      endSession()
    } else {
      await startSession()
    }
  }, [isConnected, startSession, endSession])

  const isActive = state === 'listening' || state === 'speaking'

  return (
    <button
      onClick={handleClick}
      disabled={state === 'connecting'}
      className={`${className ?? ''} ${isActive ? activeClassName ?? '' : ''}`}
      aria-label={isConnected ? 'Stop Vivid' : 'Start Vivid'}
    >
      {renderIcon ? renderIcon(state) : children}
    </button>
  )
}

// ============================================================================
// Transcript Component (standalone)
// ============================================================================

export interface VividTranscriptProps {
  className?: string
  maxTurns?: number
}

/**
 * Standalone transcript display component
 */
export function VividTranscript({ className, maxTurns = 10 }: VividTranscriptProps) {
  const { conversation, state } = useVivid()
  const containerRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight
    }
  }, [conversation])

  const recentTurns = conversation.slice(-maxTurns)

  return (
    <div ref={containerRef} className={className}>
      {recentTurns.map((turn) => (
        <div
          key={turn.id}
          className={`mb-2 ${turn.role === 'user' ? 'text-right' : 'text-left'}`}
        >
          <span
            className={`inline-block px-3 py-2 rounded-lg ${
              turn.role === 'user'
                ? 'bg-violet-500 text-white'
                : 'bg-gray-100 dark:bg-gray-800'
            }`}
          >
            {turn.content}
          </span>
        </div>
      ))}
      {state === 'processing' && (
        <div className="text-left">
          <span className="inline-block px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800">
            <span className="animate-pulse">Thinking...</span>
          </span>
        </div>
      )}
    </div>
  )
}
