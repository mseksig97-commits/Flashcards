/**
 * Types for flashcards application
 */

export interface Flashcard {
  id: string
  question: string
  answer: string
  questionImage: string
  answerImage: string
  isFavorite?: boolean
}

export interface Deck {
  id: string
  name: string
  description: string
  cards: Flashcard[]
}

export type ReviewMode = 'order' | 'random' | 'repeat'

export type AnswerKind = 'juste' | 'revoir' | 'faux'

export interface DeckFormData {
  name: string
  description: string
}