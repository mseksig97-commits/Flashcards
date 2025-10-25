/**
 * useSessionPersistence - Hook for managing session persistence and resumption
 * Handles saving and loading user session progress with localStorage
 */

import { useState, useEffect, useCallback } from 'react'
import type { ReviewMode, AnswerKind } from '../types/flashcards'

/** Session data structure */
export interface SessionData {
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
}

/** Hook return type */
interface UseSessionPersistenceReturn {
  /** Save current session state */
  saveSession: (deckId: string, currentIndex: number, results: AnswerKind[], orderSeq: number[], mode: ReviewMode, masteredCards: string[]) => void
  /** Load session state for a deck */
  loadSession: (deckId: string) => SessionData | null
  /** Delete session state for a deck */
  deleteSession: (deckId: string) => void
  /** Check if session exists for a deck */
  hasSession: (deckId: string) => boolean
}

/**
 * useSessionPersistence hook
 * Manages session persistence with localStorage for resuming study sessions
 */
export function useSessionPersistence(): UseSessionPersistenceReturn {
  const [sessions, setSessions] = useState<Record<string, SessionData>>({})

  /** Load sessions from localStorage on mount */
  useEffect(() => {
    try {
      const stored = localStorage.getItem('flashcards-sessions')
      if (stored) {
        const parsed = JSON.parse(stored)
        console.log('Sessions chargées depuis localStorage:', parsed)
        setSessions(parsed)
      } else {
        console.log('Aucune session trouvée dans localStorage')
      }
    } catch (error) {
      console.error('Error loading sessions from storage:', error)
    }
  }, [])

  /** Save sessions to localStorage whenever they change */
  useEffect(() => {
    try {
      localStorage.setItem('flashcards-sessions', JSON.stringify(sessions))
    } catch (error) {
      console.error('Error saving sessions to storage:', error)
    }
  }, [sessions])

  /**
   * Save current session state
   */
  const saveSession = useCallback((
    deckId: string, 
    currentIndex: number, 
    results: AnswerKind[], 
    orderSeq: number[], 
    mode: ReviewMode,
    masteredCards: string[]
  ) => {
    const sessionData = {
      currentIndex,
      results,
      orderSeq,
      mode,
      deckId,
      masteredCards,
      lastSaved: Date.now()
    }
    
    console.log('Sauvegarde session:', sessionData)
    
    setSessions(prev => ({
      ...prev,
      [deckId]: sessionData
    }))
  }, [])

  /**
   * Load session state for a specific deck
   */
  const loadSession = useCallback((deckId: string): SessionData | null => {
    return sessions[deckId] || null
  }, [sessions])

  /**
   * Delete session state for a specific deck
   */
  const deleteSession = useCallback((deckId: string) => {
    setSessions(prev => {
      const newSessions = { ...prev }
      delete newSessions[deckId]
      return newSessions
    })
  }, [])

  /**
   * Check if session exists for a specific deck
   */
  const hasSession = useCallback((deckId: string): boolean => {
    return !!sessions[deckId]
  }, [sessions])

  return {
    saveSession,
    loadSession,
    deleteSession,
    hasSession
  }
}
