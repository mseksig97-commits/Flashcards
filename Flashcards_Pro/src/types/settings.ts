/**
 * Types for settings and flashcard management
 */

import type { Flashcard } from './flashcards'

export interface FlashcardEdit extends Omit<Flashcard, 'id'> {
  id?: string
  pending?: boolean
}

export type CreationMethod = 'manual' | 'import' | 'ai'

export interface FlashcardCreation {
  method: CreationMethod
  cards: FlashcardEdit[]
  status: 'pending' | 'validated' | 'rejected'
}