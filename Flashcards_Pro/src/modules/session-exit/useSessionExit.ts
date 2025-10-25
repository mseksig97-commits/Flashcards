/**
 * useSessionExit - Hook for session exit workflow
 * Encapsulates modal open/close state and actions:
 * - Save and exit: persist exact session, optional external save, then navigate home
 * - Exit without saving: clear persisted session, optional external reset, then navigate home
 * The hook is UI-agnostic; it returns handlers for any modal component.
 */

import { useCallback, useMemo, useState } from 'react'
import { saveSessionProgress, clearSessionProgress } from './storage'
import { toast } from 'sonner'
import type { AnswerKind } from '../../types/flashcards'
import { useProgressStorage } from '../../hooks/useProgressStorage'

/** Hook input contract */
interface UseSessionExitProps {
  /** Deck identifier */
  deckId: string
  /** Current index within the current session order */
  currentIndex: number
  /** Full answers array for the session */
  results: AnswerKind[]
  /** Total cards currently exposed in the session */
  totalCards: number
  /** Callback to navigate to home (routing kept external) */
  onNavigateHome: () => void
  /** Optional callback to reset in-memory session state (e.g., context.reset) */
  onResetSession?: () => void
}

/** Hook return contract */
interface UseSessionExitReturn {
  /** Modal visibility state */
  isOpen: boolean
  /** Open modal */
  open: () => void
  /** Close modal */
  close: () => void
  /** Save and exit action */
  saveAndExit: () => void
  /** Exit without saving action */
  exitWithoutSaving: () => void
  /** Current progress percentage (computed from results/totalCards) */
  progressPercentage: number
}

/**
 * useSessionExit implementation
 */
export function useSessionExit({
  deckId,
  currentIndex,
  results,
  totalCards,
  onNavigateHome,
  onResetSession,
}: UseSessionExitProps): UseSessionExitReturn {
  const [isOpen, setIsOpen] = useState(false)
  const { saveProgress, resetProgress } = useProgressStorage()

  /** Compute progress percentage for display */
  const progressPercentage = useMemo(() => {
    const answered = results.filter((r) => r !== undefined && r !== null).length
    return totalCards > 0 ? Math.round((answered / totalCards) * 100) : 0
  }, [results, totalCards])

  /** Open modal */
  const open = useCallback(() => setIsOpen(true), [])
  /** Close modal */
  const close = useCallback(() => setIsOpen(false), [])

  /** Save and exit: persist resume data + external progress, then navigate */
  const saveAndExit = useCallback(() => {
    try {
      // Persist exact resume data for auto-resume
      saveSessionProgress(deckId, currentIndex, results, totalCards)

      // Also update any existing app-level progress summary (keeps compatibility)
      const answeredCount = results.filter((r) => r !== undefined && r !== null).length
      saveProgress(deckId, answeredCount, totalCards, currentIndex, results)

      close()
      toast.success('Progression sauvegardée avec succès')

      // Defer navigation to ensure storage writes are flushed
      setTimeout(() => {
        onNavigateHome()
      }, 80)
    } catch {
      // Navigate anyway, but inform user
      toast.error('Une erreur est survenue pendant la sauvegarde')
      onNavigateHome()
    }
  }, [deckId, currentIndex, results, totalCards, saveProgress, close, onNavigateHome])

  /** Exit without saving: clear resume data + external reset, then navigate */
  const exitWithoutSaving = useCallback(() => {
    try {
      // Remove any persisted resume data for this deck
      clearSessionProgress(deckId)
      // Clear app-level progress if applicable
      resetProgress(deckId)

      // Optionally reset in-memory session so next time starts at 0
      onResetSession?.()

      close()
      toast.success('Progression réinitialisée')

      setTimeout(() => {
        onNavigateHome()
      }, 50)
    } catch {
      onNavigateHome()
    }
  }, [deckId, resetProgress, onResetSession, close, onNavigateHome])

  return { isOpen, open, close, saveAndExit, exitWithoutSaving, progressPercentage }
}
