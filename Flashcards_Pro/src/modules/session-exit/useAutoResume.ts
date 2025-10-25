/**
 * useAutoResume - Auto-resume a saved session when a deck opens
 * Reads persisted session (from session-exit storage) and calls context restartFromPosition
 * to restore the user's last position and results. No UI change.
 */

import { useEffect } from 'react'
import { loadSessionProgress } from './storage'
import { useFlashcards } from '../../context/FlashcardsContext'

/** Options for auto-resume behavior */
interface UseAutoResumeOptions {
  /** If true, clears saved progress after resuming once */
  clearOnResume?: boolean
}

/**
 * useAutoResume implementation
 * @param deckId Deck identifier to resume
 * @param options Optional behavior flags
 */
export function useAutoResume(deckId: string, options?: UseAutoResumeOptions) {
  const { restartFromPosition } = useFlashcards()

  useEffect(() => {
    if (!deckId) return
    const saved = loadSessionProgress(deckId)
    if (!saved) return

    // Restore exact position and results using the app context API
    restartFromPosition(saved.currentIndex, saved.results)

    // Optionally, we could clear the saved progress after a successful resume
    // if (options?.clearOnResume) {
    //   clearSessionProgress(deckId)
    // }
  }, [deckId, restartFromPosition, options?.clearOnResume])
}
