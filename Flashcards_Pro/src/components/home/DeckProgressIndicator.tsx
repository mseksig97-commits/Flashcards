/**
 * DeckProgressIndicator - Component for displaying session progress on home page decks
 * Shows "X/Y" indicator with colored status dot and progress bar
 */

import React from 'react'
import { useSessionProgress } from '../../hooks/useSessionProgress'
import type { Deck } from '../../types/flashcards'

/** Props for DeckProgressIndicator component */
interface DeckProgressIndicatorProps {
  /** Deck to display progress for */
  deck: Deck
  /** Optional custom className */
  className?: string
}

/**
 * DeckProgressIndicator Component
 * Displays session progress with visual indicators
 */
export default function DeckProgressIndicator({ deck, className = '' }: DeckProgressIndicatorProps) {
  const { loadProgress } = useSessionProgress()
  const progress = loadProgress(deck.id)
  
  // No saved progress - show empty state
  if (!progress) {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        {/* Status dot - gray for no progress */}
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-gray-300 rounded-full" />
          <span className="text-sm font-medium text-gray-600">0/{deck.cards.length}</span>
        </div>
        
        {/* Progress bar */}
        <div className="flex-1 max-w-24">
          <div className="w-full bg-gray-200 rounded-full h-1.5">
            <div className="bg-gray-300 h-1.5 rounded-full" style={{ width: '0%' }} />
          </div>
        </div>
      </div>
    )
  }

  const { currentIndex, totalCards } = progress
  
  // Calculate display values
  const lastCardNumber = Math.min(currentIndex + 1, totalCards)
  const percentage = totalCards > 0 ? Math.round((lastCardNumber / totalCards) * 100) : 0
  const isComplete = lastCardNumber === totalCards && totalCards > 0

  // Determine color based on progress
  let statusColor = 'bg-red-500'
  let progressColor = 'bg-red-500'
  
  if (isComplete) {
    statusColor = 'bg-green-500'
    progressColor = 'bg-green-500'
  } else if (percentage >= 50) {
    statusColor = 'bg-yellow-500'
    progressColor = 'bg-yellow-500'
  } else if (percentage > 0) {
    statusColor = 'bg-blue-500'
    progressColor = 'bg-blue-500'
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Status indicator with X/Y */}
      <div className="flex items-center gap-2">
        <div className={`w-3 h-3 rounded-full ${statusColor}`} />
        <span className={`text-sm font-medium ${
          isComplete ? 'text-green-700' : 'text-gray-700'
        }`}>
          {lastCardNumber}/{totalCards}
        </span>
      </div>
      
      {/* Progress bar */}
      <div className="flex-1 max-w-24">
        <div className="w-full bg-gray-200 rounded-full h-1.5">
          <div 
            className={`h-1.5 rounded-full transition-all duration-300 ${progressColor}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </div>
  )
}