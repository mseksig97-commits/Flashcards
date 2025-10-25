/**
 * AnswerButtons - Component for answering flashcards
 */

import React from 'react'
import type { AnswerKind } from '../../types/flashcards'

interface AnswerButtonsProps {
  onAnswer: (kind: AnswerKind) => void
}

export default function AnswerButtons({ onAnswer }: AnswerButtonsProps) {
  return (
    <div className="flex space-x-4">
      <button
        onClick={() => onAnswer('faux')}
        className="px-8 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors"
      >
        Faux
      </button>
      <button
        onClick={() => onAnswer('revoir')}
        className="px-8 py-3 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-colors"
      >
        À revoir
      </button>
      <button
        onClick={() => onAnswer('juste')}
        className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-colors"
      >
        Juste
      </button>
    </div>
  )
}