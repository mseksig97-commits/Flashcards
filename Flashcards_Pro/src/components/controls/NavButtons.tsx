/**
 * NavButtons - Previous/Next/Restart navigation buttons
 */

import React from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'
import { useSessionPersistence } from '../../hooks/useSessionPersistence'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'

interface NavButtonsProps {
  onRestart: () => void
}

export default function NavButtons({ onRestart }: NavButtonsProps) {
  const { next, prev, current } = useFlashcards()
  const disabled = !current

  return (
    <div className="flex space-x-4">
      <button
        onClick={prev}
        disabled={disabled}
        className="flex items-center px-4 py-2 bg-transparent border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Carte précédente"
      >
        <ChevronLeft className="w-5 h-5" />
        Précédent
      </button>
      
      <button
        onClick={onRestart}
        disabled={disabled}
        className="flex items-center px-4 py-2 bg-transparent border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Recommencer"
      >
        <RotateCcw className="w-5 h-5" />
        Recommencer
      </button>
      
      <button
        onClick={next}
        disabled={disabled}
        className="flex items-center px-4 py-2 bg-transparent border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Carte suivante"
      >
        Suivant
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  )
}