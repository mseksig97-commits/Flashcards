/**
 * DeckProgress - Component for displaying deck progress with resume functionality
 * Shows progress percentage, current position, and allows resuming from saved state
 */

import React from 'react'
import { useProgressStorage } from '../../hooks/useProgressStorage'
import { Play } from 'lucide-react'

/** Props for DeckProgress component */
interface DeckProgressProps {
  /** ID of the deck */
  deckId: string
  /** Total number of cards in the deck */
  totalCards: number
  /** Function to start studying with saved progress */
  onStartWithProgress: (startIndex: number, savedResults: ('juste' | 'revoir' | 'faux')[]) => void
  /** Optional custom className */
  className?: string
}

/**
 * DeckProgress component
 * Displays saved progress and allows resuming from last position
 */
export default function DeckProgress({ 
  deckId, 
  totalCards, 
  onStartWithProgress, 
  className = '' 
}: DeckProgressProps) {
  const { getProgress } = useProgressStorage()
  const progress = getProgress(deckId)

  // No saved progress
  if (!progress) {
    return (
      <div className={`flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200 ${className}`}>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-gray-300 rounded-full" />
            <div>
              <p className="text-sm font-medium text-gray-700">Nouvelle session</p>
              <p className="text-xs text-gray-500">Commencez depuis le début</p>
            </div>
          </div>
        </div>
        <button
          onClick={() => onStartWithProgress(0, [])}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200 transition-all duration-200"
        >
          <Play className="w-4 h-4" />
          Démarrer
        </button>
      </div>
    )
  }

  const { answered, percentage, currentIndex, results } = progress

  return (
    <div className={`p-4 bg-white rounded-lg border border-gray-200 ${className}`}>
      {/* Progress Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${
            percentage >= 80 ? 'bg-green-500' : 
            percentage >= 50 ? 'bg-yellow-500' : 'bg-blue-500'
          }`} />
          <div>
            <p className="text-sm font-medium text-gray-700">
              Session en cours - {percentage}%
            </p>
            <p className="text-xs text-gray-500">
              {answered}/{totalCards} cartes répondues
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">Position actuelle</p>
          <p className="text-sm font-semibold text-gray-800">
            Carte {currentIndex + 1}/{totalCards}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
        <div 
          className={`h-2 rounded-full transition-all duration-300 ${
            percentage >= 80 ? 'bg-green-500' : 
            percentage >= 50 ? 'bg-yellow-500' : 'bg-blue-500'
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          onClick={() => onStartWithProgress(currentIndex, results)}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200 transition-all duration-200 font-medium"
        >
          <Play className="w-4 h-4" />
          Reprendre
        </button>
        <button
          onClick={() => onStartWithProgress(0, [])}
          className="px-4 py-2 bg-transparent border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-gray-100 transition-all duration-200"
        >
          Recommencer
        </button>
      </div>
    </div>
  )
}
