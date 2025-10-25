/**
 * Hook for managing session resumption functionality
 * Handles saving and restoring user progress across sessions
 */

import { useState, useEffect, useCallback } from 'react'
import type { ReviewMode, AnswerKind } from '../types/flashcards'

/** Session resume data structure */
export interface SessionResumeData {
  /** Current card index in the session */
  currentIndex: number
  /** Review results for tracking progress */
  results: AnswerKind[]
  /** Current presentation order */
  orderSeq: number[]
  /** Review mode */
  mode: ReviewMode
  /** Timestamp of last save */
  lastSaved: number
  /** Deck ID for session association */
  deckId: string
  /** Mastered cards for repeat mode */
  masteredCards: string[]
  /** Total cards in the deck */
  totalCards: number
  /** Answered cards count */
  answeredCount: number
}

/** Hook return type */
interface UseSessionResumeReturn {
  /** Save current session state */
  saveSessionResume: (data: Omit<SessionResumeData, 'lastSaved'>) => void
  /** Load session state for a deck */
  loadSessionResume: (deckId: string) => SessionResumeData | null
  /** Delete session state for a deck */
  deleteSessionResume: (deckId: string) => void
  /** Check if session exists for a deck */
  hasSessionResume: (deckId: string) => boolean
  /** Get resume info for display */
  getResumeInfo: (deckId: string) => { currentPosition: number; totalCards: number; progress: number } | null
}

/**
 * useSessionResume hook
 * Manages session resumption with localStorage for seamless progress continuation
 */
export function useSessionResume(): UseSessionResumeReturn {
  const [sessions, setSessions] = useState<Record<string, SessionResumeData>>({})

  /** Load sessions from localStorage on mount */
  useEffect(() => {
    try {
      const stored = localStorage.getItem('flashcards-session-resume')
      if (stored) {
        const parsed = JSON.parse(stored)
        setSessions(parsed)
      }
    } catch (error) {
      console.error('Error loading session resume from storage:', error)
    }
  }, [])

  /** Save sessions to localStorage whenever they change */
  useEffect(() => {
    try {
      localStorage.setItem('flashcards-session-resume', JSON.stringify(sessions))
    } catch (error) {
      console.error('Error saving session resume to storage:', error)
    }
  }, [sessions])

  /**
   * Save current session state for resumption
   */
  const saveSessionResume = useCallback((data: Omit<SessionResumeData, 'lastSaved'>) => {
    setSessions(prev => ({
      ...prev,
      [data.deckId]: {
        ...data,
        lastSaved: Date.now()
      }
    }))
  }, [])

  /**
   * Load session state for a specific deck
   */
  const loadSessionResume = useCallback((deckId: string): SessionResumeData | null => {
    return sessions[deckId] || null
  }, [sessions])

  /**
   * Delete session state for a specific deck
   */
  const deleteSessionResume = useCallback((deckId: string) => {
    setSessions(prev => {
      const newSessions = { ...prev }
      delete newSessions[deckId]
      return newSessions
    })
  }, [])

  /**
   * Check if session exists for a specific deck
   */
  const hasSessionResume = useCallback((deckId: string): boolean => {
    return !!sessions[deckId]
  }, [sessions])

  /**
   * Get resume information for display purposes
   */
  const getResumeInfo = useCallback((deckId: string) => {
    const session = sessions[deckId]
    if (!session) return null

    return {
      currentPosition: session.currentIndex + 1, // Convert to 1-based for display
      totalCards: session.totalCards,
      progress: session.totalCards > 0 ? Math.round((session.answeredCount / session.totalCards) * 100) : 0
    }
  }, [sessions])

  return {
    saveSessionResume,
    loadSessionResume,
    deleteSessionResume,
    hasSessionResume,
    getResumeInfo
  }
}
