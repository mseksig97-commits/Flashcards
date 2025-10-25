/**
 * decks.ts - Provides a curated list of available flashcard decks for the landing page.
 * Includes only the favorites deck as the system deck.
 */

import type { Deck } from '../types/flashcards'

/** Exported collection of decks displayed on the landing page */
export const decks: Deck[] = [
  // Only user-created decks will be stored here
  // The favorites deck is generated dynamically and protected
]