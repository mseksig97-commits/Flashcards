/**
 * DeckProgressBadge - Always-visible progress indicator for a deck (home list).
 * - Shows a high-contrast percentage badge and a responsive progress bar.
 * - Reads saved progress from localStorage (primary: flashcards-session-progress, fallback: flashcards-progress).
 * - Displays completion counter when deck has been completed at least once.
 * - Updates live when storage changes or when the app dispatches "flashcards-updated".
 */

import React, { useEffect, useMemo, useState } from 'react'
import { getDeckStats } from '../../utils/deckStats'

/** Props for DeckProgressBadge */
interface DeckProgressBadgeProps {
  /** Deck ID to read progress for */
  deckId: string
  /** Total number of cards in the deck (fallback if storage lacks total) */
  total: number
  /** Optional className for outer container */
  className?: string
}

/** Internal shape used after parsing storage */
interface ParsedProgress {
  /** Current viewed count (1-based current card number), clamped */
  viewed: number
  /** Total cards in deck */
  total: number
}

/**
 * Parse progress for a given deck from localStorage.
 * Priority:
 * 1) flashcards-session-progress (map by deckId: { currentIndex, totalCards, results })
 * 2) flashcards-session-exit (map by deckId: { currentIndex, results, totalCards })
 * 3) flashcards-progress (array of { deckId, viewed, total })
 */
function readProgress(deckId: string, fallbackTotal: number): ParsedProgress {
  try {
    // Primary: session map (live session progress)
    // We'll read it but do not immediately return: prefer the most informative non-regressive value
    let sessionViewed: number | null = null
    let sessionTotal: number | null = null
    const sessionRaw = localStorage.getItem('flashcards-session-progress')
    if (sessionRaw) {
      try {
        const map = JSON.parse(sessionRaw) as Record<string, any>
        const p = map?.[deckId]
        if (p) {
          const total = (fallbackTotal && fallbackTotal > 0)
            ? fallbackTotal
            : (typeof p.totalCards === 'number' ? p.totalCards : (typeof p.total === 'number' ? p.total : 0))

          let answeredCount = 0
          if (Array.isArray(p.results)) {
            answeredCount = p.results.filter((r: any) => r !== undefined && r !== null).length
          } else if (typeof p.answered === 'number') {
            answeredCount = p.answered
          } else if (typeof p.currentIndex === 'number') {
            answeredCount = p.currentIndex + 1
          }

          sessionViewed = Math.min(Math.max(answeredCount, 0), Math.max(total, 0))
          sessionTotal = total
        }
      } catch {
        // ignore parse errors and continue to other sources
      }
    }

    // Secondary: explicit resume data (exit save)
    const exitRaw = localStorage.getItem('flashcards-session-exit')
    let exitViewed: number | null = null
    let exitTotal: number | null = null
    if (exitRaw) {
      try {
        const exitMap = JSON.parse(exitRaw) as Record<string, any>
        const e = exitMap?.[deckId]
        if (e) {
          const total = (fallbackTotal && fallbackTotal > 0)
            ? fallbackTotal
            : (typeof e.totalCards === 'number' ? e.totalCards : 0)
          let answered = 0
          if (Array.isArray(e.results)) {
            answered = e.results.filter((r: any) => r !== undefined && r !== null).length
          } else if (typeof e.currentIndex === 'number') {
            answered = e.currentIndex + 1
          }
          exitViewed = Math.min(Math.max(answered, 0), Math.max(total, 0))
          exitTotal = total
        }
      } catch {
        // ignore parse errors
      }
    }

    // Fallback: global array
    const globalRaw = localStorage.getItem('flashcards-progress')
    let globalViewed: number | null = null
    let globalTotal: number | null = null
    if (globalRaw) {
      try {
        const arr = JSON.parse(globalRaw) as Array<{
          deckId: string
          viewed: number
          total: number
        }>
        if (Array.isArray(arr)) {
          const found = arr.find((x) => x.deckId === deckId)
          if (found) {
            globalTotal = found.total || fallbackTotal || 0
            globalViewed = Math.min(found.viewed || 0, Math.max(globalTotal, 0))
          }
        }
      } catch {
        // ignore parse errors
      }
    }

    // Decide best available non-regressive progress value
    // Priority: use the most recent session-progress if it is higher than global/exit fallback,
    // otherwise prefer the highest viewed value among sources to avoid regressing a 100% to 0%.
    const totals = [sessionTotal, exitTotal, globalTotal, fallbackTotal].filter((t) => typeof t === 'number' && t! > 0) as number[]
    const chosenTotal = totals.length > 0 ? totals[0] : 0
    const viewedCandidates = [sessionViewed ?? -1, exitViewed ?? -1, globalViewed ?? -1].map(v => v ?? -1)
    const chosenViewed = Math.max(...viewedCandidates, 0)
    if (chosenTotal > 0) {
      return { viewed: Math.min(chosenViewed, chosenTotal), total: chosenTotal }
    }
  } catch {
    // Ignore parse errors and fall back
  }

  return { viewed: 0, total: Math.max(fallbackTotal || 0, 0) }
}

/**
 * Decide color classes by percentage, ensuring strong contrast in light/dark mode.
 */
function getColorClasses(percentage: number) {
  if (percentage >= 80) {
    return {
      badge: 'bg-emerald-600 text-white',
      bar: 'bg-emerald-500',
      dot: 'bg-emerald-400',
    }
  }
  if (percentage >= 50) {
    return {
      badge: 'bg-amber-600 text-white',
      bar: 'bg-amber-500',
      dot: 'bg-amber-400',
    }
  }
  if (percentage > 0) {
    return {
      badge: 'bg-sky-600 text-white',
      bar: 'bg-sky-500',
      dot: 'bg-sky-400',
    }
  }
  return {
    badge: 'bg-slate-600 text-white',
    bar: 'bg-slate-400',
    dot: 'bg-slate-300',
  }
}

/**
 * DeckProgressBadge Component
 * - Always rendered, even at 0% (new session).
 * - Accessible: ARIA attributes and clear labels.
 * - Responsive layout for small and large screens.
 */
export default function DeckProgressBadge({
  deckId,
  total,
  className = '',
}: DeckProgressBadgeProps) {
  // Utiliser un état qui se met à jour directement avec les données lues
  const [data, setData] = useState<ParsedProgress>(() => readProgress(deckId, total))
  
  // Load completion stats for this deck
  const [completionCount, setCompletionCount] = useState<number>(0)

  // Load completion count on mount and when deckId changes
  useEffect(() => {
    const stats = getDeckStats(deckId)
    setCompletionCount(stats?.completionCount || 0)
  }, [deckId])

  // Mettre à jour les données quand deckId ou total change
  useEffect(() => {
    setData(readProgress(deckId, total))
  }, [deckId, total])

  // Listen to storage changes and custom app events to refresh progress
  useEffect(() => {
    const onChange = () => {
      setData(readProgress(deckId, total))
      // Also refresh completion count
      const stats = getDeckStats(deckId)
      setCompletionCount(stats?.completionCount || 0)
    }
    
    window.addEventListener('storage', onChange)
    window.addEventListener('flashcards-updated', onChange)
    
    return () => {
      window.removeEventListener('storage', onChange)
      window.removeEventListener('flashcards-updated', onChange)
    }
  }, [deckId, total])

  const pct = useMemo(() => {
    const denominator = data.total > 0 ? data.total : total
    if (!denominator) return 0
    return Math.max(0, Math.min(100, Math.round((data.viewed / denominator) * 100)))
  }, [data.total, data.viewed, total])

  const colors = getColorClasses(pct)

  const label =
    data.total > 0
      ? `Progression : ${pct}% (${data.viewed}/${data.total})`
      : `Progression : ${pct}%`

  return (
    <div className={`w-full ${className}`}>
      {/* Top row with strong-contrast percentage badge */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold shadow-sm ${colors.badge}`}
            title={label}
            aria-label={label}
          >
            <span className="sr-only">Progression</span>
            <span className="w-2.5 h-2.5 rounded-full bg-white/60" />
            <span>{pct}%</span>
          </div>

          {/* Completion counter badge (only shown if > 0) */}
          {completionCount > 0 && (
            <div
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100 shadow-sm"
              title={`Complété ${completionCount} fois`}
              aria-label={`Complété ${completionCount} fois`}
            >
              <span>✓</span>
              <span>{completionCount}×</span>
            </div>
          )}
        </div>

        {/* Text summary for larger screens, subtle and accessible */}
        <div className="hidden sm:block text-xs text-slate-600 dark:text-slate-300">
          {data.total > 0 ? `${data.viewed}/${data.total} cartes` : 'Nouvelle session'}
        </div>
      </div>

      {/* Progress bar - highly visible, responsive, accessible */}
      <div
        className="mt-2 w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Barre de progression du set"
        title={label}
      >
        <div
          className={`h-2 ${colors.bar} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
