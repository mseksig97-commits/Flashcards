/**
 * SessionResumeToast - Toast component to indicate session resumption
 * Provides visual feedback when a session is resumed from saved progress
 */

import React from 'react'
import { CheckCircle, RotateCcw } from 'lucide-react'

interface SessionResumeToastProps {
  /** Whether the toast is visible */
  isVisible: boolean
  /** Current position in the deck */
  currentPosition: number
  /** Total cards in the deck */
  totalCards: number
  /** Progress percentage */
  progress: number
  /** Function to handle restart from beginning */
  onRestart?: () => void
}

/**
 * SessionResumeToast Component
 * Displays session resumption information with option to restart
 */
export default function SessionResumeToast({
  isVisible,
  currentPosition,
  totalCards,
  progress,
  onRestart
}: SessionResumeToastProps) {
  if (!isVisible) return null

  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-5 duration-300">
      <div className="bg-white rounded-xl shadow-2xl border border-green-200 p-4 max-w-sm mx-4">
        <div className="flex items-start space-x-3">
          {/* Success Icon */}
          <div className="flex-shrink-0">
            <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
          </div>
          
          {/* Content */}
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-semibold text-gray-900 mb-1">
              Session reprise
            </h4>
            <p className="text-xs text-gray-600 mb-2">
              Vous avez repris à la carte {currentPosition} sur {totalCards}
            </p>
            
            {/* Progress Bar */}
            <div className="w-full bg-gray-200 rounded-full h-1.5 mb-2">
              <div 
                className="bg-green-600 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            
            {/* Progress Text */}
            <div className="flex justify-between items-center text-xs text-gray-500">
              <span>Progression: {progress}%</span>
              <span>{currentPosition}/{totalCards} cartes</span>
            </div>
          </div>
          
          {/* Restart Button */}
          {onRestart && (
            <button
              onClick={onRestart}
              className="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600 transition-colors"
              title="Recommencer depuis le début"
              aria-label="Recommencer depuis le début"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
