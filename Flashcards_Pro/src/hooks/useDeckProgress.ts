/**
 * Custom hook for managing deck progress tracking in real-time
 * Tracks answered cards per deck and persists progress across sessions
 */

import { useState, useEffect, useCallback } from 'react'

/** Progress data structure for a deck */
export interface DeckProgress {
  /** Set of card IDs that have been answered in this deck */
  answeredCardIds: Set<string>
  /** Total cards in the deck */
  totalCards: number
  /** Timestamp of last update */
  lastUpdated: number
}

/** Hook return type */
interface UseDeckProgressReturn {
  /** Mark a card as answered in a specific deck */
  markCardAsAnswered: (deckId: string, cardId: string) => void
  /** Get progress for a specific deck */
  getDeckProgress: (deckId: string) => DeckProgress
  /** Reset progress for a specific deck */
  resetDeckProgress: (deckId: string) => void
  /** Get answered count for a deck */
  getAnsweredCount: (deckId: string) => number
  /** Update total cards for a deck */
  updateTotalCards: (deckId: string, totalCards: number) => void
}

/**
 * useDeckProgress - Hook for real-time deck progress tracking
 */
export function useDeckProgress(): UseDeckProgressReturn {
  const [progressData, setProgressData] = useState<Record<string, DeckProgress>>({})

  /** Load progress from localStorage on mount */
  useEffect(() => {
    try {
      const stored = localStorage.getItem('flashcards-deck-progress')
      if (stored) {
        const parsed = JSON.parse(stored)
        // Convert arrays back to Sets
        const converted: Record<string, DeckProgress> = {}
        Object.keys(parsed).forEach(deckId => {
          converted[deckId] = {
            answeredCardIds: new Set(parsed[deckId].answeredCardIds),
            totalCards: parsed[deckId].totalCards,
            lastUpdated: parsed[deckId].lastUpdated
          }
        })
        setProgressData(converted)
      }
    } catch (error) {
      console.error('Error loading deck progress:', error)
    }
  }, [])

  /** Save progress to localStorage whenever it changes */
  useEffect(() => {
    try {
      // Convert Sets to arrays for JSON serialization
      const toStore: Record<string, any> = {}
      Object.keys(progressData).forEach(deckId => {
        toStore[deckId] = {
          answeredCardIds: Array.from(progressData[deckId].answeredCardIds),
          totalCards: progressData[deckId].totalCards,
          lastUpdated: progressData[deckId].lastUpdated
        }
      })
      localStorage.setItem('flashcards-deck-progress', JSON.stringify(toStore))
    } catch (error) {
      console.error('Error saving deck progress:', error)
    }
  }, [progressData])

  /** Mark a card as answered in a specific deck */
  const markCardAsAnswered = useCallback((deckId: string, cardId: string) => {
    setProgressData(prev => {
      const deckProgress = prev[deckId] || { 
        answeredCardIds: new Set<string>(), 
        totalCards: 0, 
        lastUpdated: Date.now() 
      }
      
      const newAnsweredIds = new Set(deckProgress.answeredCardIds)
      newAnsweredIds.add(cardId)
      
      return {
        ...prev,
        [deckId]: {
          ...deckProgress,
          answeredCardIds: newAnsweredIds,
          lastUpdated: Date.now()
        }
      }
    })
  }, [])

  /** Get progress for a specific deck */
  const getDeckProgress = useCallback((deckId: string): DeckProgress => {
    return progressData[deckId] || { 
      answeredCardIds: new Set<string>(), 
      totalCards: 0, 
      lastUpdated: 0 
    }
  }, [progressData])

  /** Reset progress for a specific deck */
  const resetDeckProgress = useCallback((deckId: string) => {
    setProgressData(prev => {
      const newData = { ...prev }
      delete newData[deckId]
      return newData
    })
  }, [])

  /** Get answered count for a deck */
  const getAnsweredCount = useCallback((deckId: string): number => {
    const progress = progressData[deckId]
    return progress ? progress.answeredCardIds.size : 0
  }, [progressData])

  /** Update total cards when deck changes */
  const updateTotalCards = useCallback((deckId: string, totalCards: number) => {
    setProgressData(prev => {
      const deckProgress = prev[deckId] || { 
        answeredCardIds: new Set<string>(), 
        totalCards: 0, 
        lastUpdated: Date.now() 
      }
      
      return {
        ...prev,
        [deckId]: {
          ...deckProgress,
          totalCards
        }
      }
    })
  }, [])

  return {
    markCardAsAnswered,
    getDeckProgress,
    resetDeckProgress,
    getAnsweredCount,
    updateTotalCards
  }
}
