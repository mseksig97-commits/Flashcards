/**
 * RealTimeProgress - Component for displaying real-time answered cards progress
 * Shows current answered count out of total cards with visual indicator
 */

import React from 'react'
import { useDeckProgress } from '../../hooks/useDeckProgress'

/** Props for RealTimeProgress component */
interface RealTimeProgressProps {
  /** ID of the deck to track */
  deckId: string
  /** Total number of cards in the deck */
  totalCards: number
  /** Optional custom className */
  className?: string
}

/**
 * RealTimeProgress component
 * Displays real-time progress of answered cards in a deck
 */
export default function RealTimeProgress({ 
  deckId, 
  totalCards, 
  className = '' 
}: RealTimeProgressProps) {
  const { getAnsweredCount } = useDeckProgress()
  const answeredCount = getAnsweredCount(deckId)
  
  // Calculate completion percentage
  const completionPercentage = totalCards > 0 ? Math.round((answeredCount / totalCards) * 100) : 0
  
  // Determine color based on completion
  const getProgressColor = () => {
    if (completionPercentage >= 80) return 'text-green-600'
    if (completionPercentage >= 50) return 'text-yellow-600'
    return 'text-blue-600'
  }

  return (
    <div 
      className={`flex items-center gap-2 ${className}`}
      role="status"
      aria-label={`Progression : ${answeredCount} sur ${totalCards} cartes répondues (${completionPercentage}%)`}
    >
      {/* Progress indicator */}
      <div className="flex-shrink-0">
        <div className="w-4 h-4 flex items-center justify-center">
          <div 
            className={`w-3 h-3 rounded-full ${getProgressColor()} transition-colors duration-300`}
            title={`${completionPercentage}% de complétion`}
          />
        </div>
      </div>
      
      {/* Count display */}
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span>Progression :</span>
          <span className={`font-bold ${getProgressColor()} transition-colors duration-300`}>
            {answeredCount}/{totalCards} cartes
          </span>
        </div>
      </div>
    </div>
  )
}
