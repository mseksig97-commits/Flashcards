/**
 * useProgressStorage - Hook for managing progress storage and persistence
 * Provides functions to save, reset, and retrieve deck progress with localStorage
 */

import { useState, useEffect, useCallback } from 'react'

/** Progress data structure for a deck */
export interface ProgressData {
  /** Number of answered cards */
  answered: number
  /** Total cards in the deck */
  total: number
  /** Completion percentage */
  percentage: number
  /** Timestamp of last update */
  lastUpdated: number
  /** Current card index for resuming */
  currentIndex: number
  /** Review results for tracking progress */
  results: ('juste' | 'revoir' | 'faux')[]
}

/** Hook return type */
interface UseProgressStorageReturn {
  /** Save progress for a deck */
  saveProgress: (deckId: string, answered: number, total: number, currentIndex: number, results: ('juste' | 'revoir' | 'faux')[]) => void
  /** Get progress for a deck */
  getProgress: (deckId: string) => ProgressData | null
  /** Reset progress for a deck */
  resetProgress: (deckId: string) => void
  /** Get all saved progress */
  getAllProgress: () => Record<string, ProgressData>
}

/**
 * useProgressStorage hook
 * Manages deck progress persistence with localStorage
 */
export function useProgressStorage(): UseProgressStorageReturn {
  const [progressData, setProgressData] = useState<Record<string, ProgressData>>({})

  /** Load progress from localStorage on mount */
  useEffect(() => {
    try {
      const stored = localStorage.getItem('flashcards-session-progress')
      if (stored) {
        const parsed = JSON.parse(stored)
        setProgressData(parsed)
      }
    } catch (error) {
      console.error('Error loading progress from storage:', error)
    }
  }, [])

  /** Save progress to localStorage whenever it changes */
  useEffect(() => {
    try {
      localStorage.setItem('flashcards-session-progress', JSON.stringify(progressData))
    } catch (error) {
      console.error('Error saving progress to storage:', error)
    }
  }, [progressData])

  /**
   * Save progress for a specific deck
   */
  const saveProgress = useCallback((
    deckId: string, 
    answered: number, 
    total: number, 
    currentIndex: number,
    results: ('juste' | 'revoir' | 'faux')[]
  ) => {
    const percentage = total > 0 ? Math.round((answered / total) * 100) : 0
    
    setProgressData(prev => ({
      ...prev,
      [deckId]: {
        answered,
        total,
        percentage,
        currentIndex,
        results,
        lastUpdated: Date.now()
      }
    }))
  }, [])

  /**
   * Get progress for a specific deck
   */
  const getProgress = useCallback((deckId: string): ProgressData | null => {
    return progressData[deckId] || null
  }, [progressData])

  /**
   * Reset progress for a specific deck
   */
  const resetProgress = useCallback((deckId: string) => {
    setProgressData(prev => {
      const newData = { ...prev }
      delete newData[deckId]
      return newData
    })
  }, [])

  /**
   * Get all saved progress
   */
  const getAllProgress = useCallback((): Record<string, ProgressData> => {
    return progressData
  }, [progressData])

  return {
    saveProgress,
    getProgress,
    resetProgress,
    getAllProgress
  }
}
