/**
 * ModeSelector - Component for selecting review mode (order, random, repeat)
 */

import React from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'
import type { ReviewMode } from '../../types/flashcards'

const MODES: { value: ReviewMode; label: string }[] = [
  { value: 'order', label: 'Ordre' },
  { value: 'random', label: 'Aléatoire' },
  { value: 'repeat', label: 'Répétition' },
]

export default function ModeSelector() {
  const { mode, setMode } = useFlashcards()

  return (
    <div className="flex space-x-2 p-2 bg-white rounded-lg shadow-sm border border-gray-200">
      {MODES.map((m) => (
        <button
          key={m.value}
          onClick={() => setMode(m.value)}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            mode === m.value
              ? 'bg-blue-600 text-white'
              : 'bg-transparent text-gray-700 hover:bg-gray-100'
          }`}
          aria-pressed={mode === m.value}
        >
          {m.label}
        </button>
      ))}
    </div>
  )
}