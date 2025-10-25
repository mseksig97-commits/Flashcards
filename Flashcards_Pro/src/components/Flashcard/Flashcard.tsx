/**
 * Flashcard - Animated flashcard component with flip effect
 */

import React, { useState, useEffect } from 'react'
import type { Flashcard as FlashcardType } from '../../types/flashcards'
import { useImageUrl } from '../../hooks/useImageUrl'

interface FlashcardProps {
  card: FlashcardType
  isAnswering: boolean
}

export default function Flashcard({ card, isAnswering }: FlashcardProps) {
  const [isFlipped, setIsFlipped] = useState(false)
  const questionImageUrl = useImageUrl(card.questionImage)
  const answerImageUrl = useImageUrl(card.answerImage)

  const handleFlip = () => {
    setIsFlipped(!isFlipped)
  }

  // Reset to front side whenever the card changes or when answering
  useEffect(() => {
    setIsFlipped(false)
  }, [card])

  return (
    <div 
      className="w-96 h-64 cursor-pointer perspective-1000"
      onClick={handleFlip}
    >
      <div className={`relative w-full h-full transition-transform duration-500 transform-style-preserve-3d ${
        isFlipped ? 'rotate-y-180' : ''
      }`}>
        {/* Front side */}
        <div className="absolute inset-0 bg-white rounded-xl shadow-lg backface-hidden flex flex-col items-center justify-center p-6 border-2 border-blue-200">
          <div className="flex-1 flex items-center justify-center">
            <p className="text-xl font-semibold text-gray-800 text-center">
              {card.question}
            </p>
          </div>
          {questionImageUrl && (
            <div className="mt-4 w-20 h-20 rounded overflow-hidden">
              <img 
                src={questionImageUrl} 
                alt="Question" 
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <p className="text-sm text-gray-500 mt-4">Cliquez pour retourner</p>
        </div>

        {/* Back side */}
        <div className="absolute inset-0 bg-white rounded-xl shadow-lg backface-hidden rotate-y-180 flex flex-col items-center justify-center p-6 border-2 border-green-200">
          <div className="flex-1 flex items-center justify-center">
            <p className="text-xl font-semibold text-gray-800 text-center">
              {card.answer}
            </p>
          </div>
          {answerImageUrl && (
            <div className="mt-4 w-20 h-20 rounded overflow-hidden">
              <img 
                src={answerImageUrl} 
                alt="Réponse" 
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <p className="text-sm text-gray-500 mt-4">Cliquez pour retourner</p>
        </div>
      </div>
    </div>
  )
}