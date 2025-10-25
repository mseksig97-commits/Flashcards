/**
 * TestContext - Component to test if context functions are working
 */

import React from 'react'
import { useFlashcards } from '../context/FlashcardsContext'

export default function TestContext() {
  const { 
    deck, 
    updateCard, 
    addCard, 
    deleteCard,
    pendingCards,
    addPendingCard,
    validatePendingCard,
    rejectPendingCard
  } = useFlashcards()

  console.log('Context functions available:', {
    updateCard: typeof updateCard,
    addCard: typeof addCard,
    deleteCard: typeof deleteCard,
    addPendingCard: typeof addPendingCard,
    validatePendingCard: typeof validatePendingCard,
    rejectPendingCard: typeof rejectPendingCard
  })

  return (
    <div style={{ display: 'none' }}>
      Test Component - Check console for context function availability
    </div>
  )
}
