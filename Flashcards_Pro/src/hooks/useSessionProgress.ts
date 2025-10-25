/**
 * useSessionProgress - Hook for managing session progress persistence
 * Handles saving and loading user session progress with localStorage
 */

import { useState, useEffect, useCallback } from 'react'
import type { AnswerKind } from '../types/flashcards'

/** Session data structure */
export interface SavedProgress {
  /** Current card index in the session */
  currentIndex: number
  /** Review results for tracking progress */
  results: AnswerKind[]
  /** Total cards in the deck */
  totalCards: number
  /** Timestamp of last save */
  savedAt: number
}

/** Hook return type */
interface UseSessionProgressReturn {
  /** Save current session state */
  saveProgress: (deckId: string, currentIndex: number, results: AnswerKind[], totalCards: number) => void
  /** Load session state for a deck */
  loadProgress: (deckId: string) => SavedProgress | null
  /** Delete session state for a deck */
  deleteProgress: (deckId: string) => void
  /** Check if session exists for a deck */
  hasProgress: (deckId: string) => boolean
}

/** Storage key for session progress */
const STORAGE_KEY = 'flashcards-session-progress'

/**
 * useSessionProgress hook
 * Manages session persistence with localStorage for resuming study sessions
 */
export function useSessionProgress(): UseSessionProgressReturn {
  const [progressMap, setProgressMap] = useState<Record<string, SavedProgress>>({})

  /** Load progress from localStorage on mount */
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        setProgressMap(parsed)
      }
    } catch (error) {
      console.error('Error loading session progress from storage:', error)
    }
  }, [])

  /** Save progress to localStorage whenever it changes */
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progressMap))
    } catch (error) {
      console.error('Error saving session progress to storage:', error)
    }
  }, [progressMap])

  /**
   * Save current session progress
   */
  const saveProgress = useCallback((deckId: string, currentIndex: number, results: AnswerKind[], totalCards: number) => {
    const progress: SavedProgress = {
      currentIndex,
      results,
      totalCards,
      savedAt: Date.now()
    }
    
    setProgressMap(prev => ({
      ...prev,
      [deckId]: progress
    }))
    
    // Also update the global progress for home page display
    try {
      const rawProgress = localStorage.getItem('flashcards-progress')
      let progressArr: Array<{ deckId: string; viewed: number; total: number }> = rawProgress ? JSON.parse(rawProgress) : []
      if (!Array.isArray(progressArr)) progressArr = []

      const answeredCount = results.filter(r => r !== undefined && r !== null).length
      const viewed = Math.min(answeredCount, totalCards)
      const entry = { deckId, viewed, total: totalCards }
      const idx = progressArr.findIndex((p) => p.deckId === deckId)
      if (idx >= 0) progressArr[idx] = entry
      else progressArr.push(entry)

      localStorage.setItem('flashcards-progress', JSON.stringify(progressArr))
      
      // Notify Home to refresh immediately
      window.dispatchEvent(new Event('flashcards-updated'))
    } catch (e) {
      console.error('Error updating global progress:', e)
    }
  }, [])

  /**
   * Load session state for a specific deck
   */
  const loadProgress = useCallback((deckId: string): SavedProgress | null => {
    return progressMap[deckId] || null
  }, [progressMap])

  /**
   * Delete session state for a specific deck
   */
  const deleteProgress = useCallback((deckId: string) => {
    setProgressMap(prev => {
      const newMap = { ...prev }
      delete newMap[deckId]
      return newMap
    })
  }, [])

  /**
   * Check if session exists for a specific deck
   */
  const hasProgress = useCallback((deckId: string): boolean => {
    return !!progressMap[deckId]
  }, [progressMap])

  return {
    saveProgress,
    loadProgress,
    deleteProgress,
    hasProgress
  }
}