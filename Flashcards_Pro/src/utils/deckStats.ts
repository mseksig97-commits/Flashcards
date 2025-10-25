/**
 * deckStats - Utilities for tracking deck completion count and stats
 * 
 * Tracks:
 * - Completion count: number of times a deck was fully completed
 * - Last session percent: percent of correct answers in the most recent active session
 * - Progress: current position in deck (for partial sessions)
 */

export interface DeckStats {
  /** Number of times the deck was completed in full (not including partial reviews) */
  completionCount: number
  /** Percentage of correct answers from the last active session */
  lastSessionPercent: number
  /** Timestamp of last update */
  lastUpdated: number
}

const STATS_KEY = 'flashcards-deck-stats'

/**
 * Get stats for a specific deck
 */
export function getDeckStats(deckId: string): DeckStats | null {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return null
    
    const allStats = JSON.parse(raw) as Record<string, DeckStats>
    return allStats[deckId] || null
  } catch {
    return null
  }
}

/**
 * Save stats for a specific deck
 */
export function saveDeckStats(deckId: string, stats: DeckStats): void {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    const allStats: Record<string, DeckStats> = raw ? JSON.parse(raw) : {}
    
    allStats[deckId] = {
      ...stats,
      lastUpdated: Date.now()
    }
    
    localStorage.setItem(STATS_KEY, JSON.stringify(allStats))
    window.dispatchEvent(new Event('flashcards-updated'))
  } catch (error) {
    console.error('Error saving deck stats:', error)
  }
}

/**
 * Increment completion count for a deck (only when fully completed, not in partial review mode)
 */
export function incrementCompletionCount(deckId: string): void {
  const stats = getDeckStats(deckId) || {
    completionCount: 0,
    lastSessionPercent: 0,
    lastUpdated: Date.now()
  }
  
  stats.completionCount++
  saveDeckStats(deckId, stats)
}

/**
 * Update last session percentage (from last active revision)
 */
export function updateLastSessionPercent(deckId: string, percent: number): void {
  const stats = getDeckStats(deckId) || {
    completionCount: 0,
    lastSessionPercent: 0,
    lastUpdated: Date.now()
  }
  
  stats.lastSessionPercent = percent
  saveDeckStats(deckId, stats)
}

/**
 * Clear stats for a deck (when deck is deleted or reset)
 */
export function clearDeckStats(deckId: string): void {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return
    
    const allStats = JSON.parse(raw) as Record<string, DeckStats>
    delete allStats[deckId]
    
    localStorage.setItem(STATS_KEY, JSON.stringify(allStats))
    window.dispatchEvent(new Event('flashcards-updated'))
  } catch (error) {
    console.error('Error clearing deck stats:', error)
  }
}

/**
 * Update stats when cards are deleted from a deck
 * Adjusts percentages and progress based on new card count
 */
export function updateStatsAfterCardDeletion(deckId: string, oldCardCount: number, newCardCount: number): void {
  // If all cards deleted, clear stats
  if (newCardCount === 0) {
    clearDeckStats(deckId)
    return
  }
  
  // Stats remain the same; percentages are independent of card count
  // Completion count stays as-is (represents historical completions)
  // Progress will be handled separately by the progress system
}
