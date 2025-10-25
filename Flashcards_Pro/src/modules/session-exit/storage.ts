/**
 * Session Exit - Local storage helpers
 * Provides small utilities to persist and load exact session resume data per deck
 */

import type { AnswerKind } from '../../types/flashcards'

/** LocalStorage key for session exit progress map */
const STORAGE_KEY = 'flashcards-session-exit'

/** Structure of a single deck saved session */
export interface SavedSession {
  /** Deck identifier */
  deckId: string
  /** Current index (position) when exiting */
  currentIndex: number
  /** All answer results aligned with the session indices */
  results: AnswerKind[]
  /** Total cards at save time (metadata) */
  totalCards: number
  /** Timestamp of save (ms) */
  savedAt: number
}

/** Map deckId -> saved session */
type SavedMap = Record<string, SavedSession>

/**
 * readAll - Safely reads the whole saved sessions map
 */
function readAll(): SavedMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as SavedMap) : {}
  } catch {
    return {}
  }
}

/**
 * writeAll - Persists the whole saved sessions map
 */
function writeAll(map: SavedMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // No-op on write error
  }
}

/**
 * saveSessionProgress - Persist exact session state for a deck
 */
export function saveSessionProgress(
  deckId: string,
  currentIndex: number,
  results: AnswerKind[],
  totalCards: number
) {
  const map = readAll()
  map[deckId] = {
    deckId,
    currentIndex,
    results,
    totalCards,
    savedAt: Date.now(),
  }
  writeAll(map)
}

/**
 * loadSessionProgress - Load saved session for a deck (or null)
 */
export function loadSessionProgress(deckId: string): SavedSession | null {
  const map = readAll()
  return map[deckId] ?? null
}

/**
 * clearSessionProgress - Remove saved session for a deck
 */
export function clearSessionProgress(deckId: string) {
  const map = readAll()
  if (map[deckId]) {
    delete map[deckId]
    writeAll(map)
  }
}

/**
 * getSavedPercent - Helper to compute percent from a saved session
 * Note: If total is zero, returns 0 to avoid NaN
 */
export function getSavedPercent(save: SavedSession | null): number {
  if (!save) return 0
  const answered = save.results.filter((r) => r !== undefined && r !== null).length
  const total = save.totalCards || 0
  return total > 0 ? Math.round((answered / total) * 100) : 0
}
