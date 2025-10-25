/**
 * StudyProgress - Progress bar and label component
 */

import React from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'

export default function StudyProgress() {
  const { labelX, labelY, percent } = useFlashcards()

  return (
    <div className="w-full max-w-md space-y-2">
      <div className="flex justify-between text-sm text-gray-600">
        <span>Progression</span>
        <span>{labelX} sur {labelY}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div 
          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}