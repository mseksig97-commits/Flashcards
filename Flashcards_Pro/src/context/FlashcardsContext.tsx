/**
 * FlashcardsContext - Global state management for flashcards application.
 * Enhancement: support "temporary partial review session" without altering or persisting the base deck.
 * - baseDeck: persisted deck (saved to localStorage)
 * - deck (exposed): computed deck = baseDeck OR filtered view of baseDeck when a partial session is active
 * - sessionIndices: list of indices in baseDeck.cards defining the current temporary session view (null = full deck)
 *
 * Key points:
 * - All mutations (add/update/delete cards) apply to baseDeck only.
 * - Persistence and deck-list sync write baseDeck, never the filtered deck.
 * - Order, current, progress, etc. operate on the exposed deck (which may be filtered for the session).
 * - Methods startPartialReview/endPartialReview toggle the temporary session view without touching baseDeck.
 */

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import type { Flashcard, Deck, ReviewMode, AnswerKind } from '../types/flashcards'
// No longer need to import defaultDeck as we're removing system decks
import { toast } from 'sonner'
import { useDeckProgress } from '../hooks/useDeckProgress'
import { useSessionProgress } from '../hooks/useSessionProgress'

/** Context value contract for consumers */
interface FlashcardsContextType {
  /** Exposed deck (may be a filtered view during a partial session) */
  deck: Deck
  /** Currently displayed card, computed from order and index */
  current: Flashcard | null
  /** Position in current session order */
  currentIndex: number
  /** Whether the session is finished */
  finished: boolean
  /** Review mode (order, random, repeat) */
  mode: ReviewMode
  /** Answers for the current session, aligned to the session order indices */
  results: AnswerKind[]
  /** Current presentation order (array of absolute indices into base deck when not filtered; into session deck when filtered) */
  orderSeq: number[]
  /** Cards in pending list (not yet validated into base deck) */
  pendingCards: Flashcard[]
  /** Mastered cards (repeat mode) */
  masteredCards: Set<string>
  /** Favorite cards set */
  favoriteCards: Set<string>
  /** Progress labels for UI */
  labelX: string
  labelY: string
  /** Progress percentage for UI */
  percent: number

  /** Controls and mutations */
  setMode: (mode: ReviewMode) => void
  setOrderSeq: (orderSeq: number[]) => void
  setMasteredCards: (masteredCards: Set<string>) => void
  next: () => void
  prev: () => void
  answer: (kind: AnswerKind) => void
  reset: () => void
  restart: () => void
  restartFromPosition: (startIndex: number, savedResults: ('juste' | 'revoir' | 'faux')[]) => void

  updateCard: (id: string, updates: Partial<Flashcard>) => void
  addCard: (card: Flashcard) => void
  deleteCard: (id: string) => void
  deleteMultipleCards: (ids: string[]) => void
  reorderCards: (fromIndex: number, toIndex: number) => void
  addPendingCard: (card: Flashcard) => void
  validatePendingCard: (id: string) => void
  rejectPendingCard: (id: string) => void
  updatePendingCard: (id: string, updates: Partial<Flashcard>) => void

  /** Replace the base deck (used when selecting a deck or confirming settings) */
  replaceDeck: (newDeck: Deck, options?: { keepSession?: boolean }) => void
  /** Replace the entire pending list */
  replacePendingCards: (newPendingCards: Flashcard[]) => void

  /** Favorites helpers */
  toggleFavorite: (id: string) => void
  isCardFavorite: (id: string) => boolean

  /** Partial review helpers */
  startPartialReview: (indices: number[]) => void
  endPartialReview: () => void
}

const FlashcardsContext = createContext<FlashcardsContextType | undefined>(undefined)

/**
 * FlashcardsProvider - Provides the global flashcards state to the app.
 * Now separates baseDeck (persisted) from a computed deck (may be filtered for session).
 */
export function FlashcardsProvider({ children }: { children: React.ReactNode }) {
  /**
   * loadFromStorage - safe JSON parse from localStorage with fallback.
   */
  const loadFromStorage = <T,>(key: string, defaultValue: T): T => {
    try {
      const item = localStorage.getItem(key)
      return item ? JSON.parse(item) : defaultValue
    } catch (error) {
      console.error(`Error loading ${key} from localStorage:`, error)
      return defaultValue
    }
  }

  // Persisted base deck (never filtered for session)
  const [baseDeck, setBaseDeck] = useState<Deck>(() => {
    const storedDeck = loadFromStorage<Deck | null>('flashcards-deck', null)
    if (storedDeck) {
      // Filtrer les decks temporaires au niveau le plus bas
      if (storedDeck.name === 'Test' || storedDeck.id.includes('default')) {
        console.log('Deck temporaire détecté et ignoré dans baseDeck:', storedDeck.name)
        // Créer un deck utilisateur vide à la place
        return {
          id: 'user-deck',
          name: 'Mon deck',
          description: 'Créez vos propres flashcards',
          cards: []
        }
      }
      return storedDeck
    }
    // Create empty deck if none exists
    return {
      id: 'user-deck',
      name: 'Mon deck',
      description: 'Créez vos propres flashcards',
      cards: []
    }
  })

  // Temporary session filter: list of indices into baseDeck.cards; null = no filter (full deck)
  const [sessionIndices, setSessionIndices] = useState<number[] | null>(null)

  // Session state
  const [mode, setMode] = useState<ReviewMode>('order')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [results, setResults] = useState<AnswerKind[]>([])
  const [orderSeq, setOrderSeqState] = useState<number[]>([])
  const [pendingCards, setPendingCards] = useState<Flashcard[]>(
    () => loadFromStorage('flashcards-pending', [])
  )
  const [masteredCards, setMasteredCardsState] = useState<Set<string>>(new Set())

  const setMasteredCards = useCallback((newMasteredCards: Set<string>) => {
    setMasteredCardsState(newMasteredCards)
  }, [])
  const [favoriteCards, setFavoriteCards] = useState<Set<string>>(() => {
    const stored = loadFromStorage<string[]>('flashcards-favorites', [])
    return new Set(stored)
  })

  // Real-time progress tracking
  const { markCardAsAnswered, updateTotalCards } = useDeckProgress()
  const { saveProgress } = useSessionProgress()

  /**
   * deck - Exposed deck for UI/engine.
   * If a partial session is active, it's a filtered view of baseDeck by sessionIndices.
   * Otherwise it's exactly baseDeck.
   */
  const deck: Deck = useMemo(() => {
    if (!sessionIndices) return baseDeck
    const filteredCards = sessionIndices
      .map((idx) => baseDeck.cards[idx])
      .filter((c): c is Flashcard => !!c)
    return { ...baseDeck, cards: filteredCards }
  }, [baseDeck, sessionIndices])

  // Persist baseDeck only (never persist the filtered session deck)
  useEffect(() => {
    try {
      localStorage.setItem('flashcards-deck', JSON.stringify(baseDeck))
    } catch (e) {
      console.error('Error persisting deck:', e)
    }
  }, [baseDeck])

  // Persist mastered cards
  useEffect(() => {
    try {
      localStorage.setItem('flashcards-mastered', JSON.stringify([...masteredCards]))
    } catch (e) {
      console.error('Error persisting mastered cards:', e)
    }
  }, [masteredCards])

  // Persist current session state
  useEffect(() => {
    try {
      const sessionState = {
        currentIndex,
        results,
        orderSeq,
        mode,
        lastSaved: Date.now()
      }
      localStorage.setItem('flashcards-session-state', JSON.stringify(sessionState))
    } catch (e) {
      console.error('Error persisting session state:', e)
    }
  }, [currentIndex, results, orderSeq, mode])

  /**
   * Sync baseDeck into the persisted deck list (flashcards-decks).
   * Rule: update only if the deck already exists in the list. Never (re)create it here.
   * This prevents a deck deleted from the list from being resurrected on refresh.
   */
  useEffect(() => {
    try {
      const raw = localStorage.getItem('flashcards-decks')
      const list: Deck[] = raw ? JSON.parse(raw) : []

      const idx = list.findIndex((d) => d.id === baseDeck.id)
      if (idx >= 0) {
        const updated: Deck = {
          ...list[idx],
          ...baseDeck,
          description: (baseDeck as Deck).description ?? list[idx]?.description ?? '',
        }
        list[idx] = updated
        localStorage.setItem('flashcards-decks', JSON.stringify(list))
      }
      // If not found, do nothing: deletion should persist.
    } catch (e) {
      console.error('Error syncing deck to deck list:', e)
    }
  }, [baseDeck])

  /**
   * If the current baseDeck has been deleted from the deck list, switch to a fresh empty deck
   * to avoid re-adding the deleted one on next edits.
   */
  useEffect(() => {
    const handleDecksUpdate = () => {
      try {
        // Ne jamais remplacer un deck virtuel (ex: 'favorites') même s'il n'existe pas dans la liste persistée
        if (baseDeck.id === 'favorites') {
          return
        }
        const raw = localStorage.getItem('flashcards-decks')
        const list: Deck[] = raw ? JSON.parse(raw) : []
        const exists = list.some((d) => d.id === baseDeck.id)
        if (!exists) {
          setBaseDeck((prev) => {
            // If still absent, swap to a neutral user deck
            if (!list.some((d) => d.id === prev.id)) {
              return {
                id: `user-deck-${Date.now()}`,
                name: 'Mon deck',
                description: 'Créez vos propres flashcards',
                cards: [],
              }
            }
            return prev
          })
        }
      } catch (e) {
        // no-op
      }
    }

    window.addEventListener('flashcards-updated', handleDecksUpdate)
    window.addEventListener('storage', handleDecksUpdate)
    return () => {
      window.removeEventListener('flashcards-updated', handleDecksUpdate)
      window.removeEventListener('storage', handleDecksUpdate)
    }
  }, [baseDeck.id])

  // Persist pending cards and favorites
  useEffect(() => {
    localStorage.setItem('flashcards-pending', JSON.stringify(pendingCards))
  }, [pendingCards])

  useEffect(() => {
    localStorage.setItem('flashcards-favorites', JSON.stringify([...favoriteCards]))
  }, [favoriteCards])

  // Configure order sequence whenever mode/deck/mastered/session changes
  // But skip if we're restoring a session
  const [isRestoringSession, setIsRestoringSession] = useState(false)
  
  useEffect(() => {
    if (isRestoringSession) {
      setIsRestoringSession(false)
      return
    }
    
    if (mode === 'random') {
      const shuffled = [...Array(deck.cards.length).keys()].sort(() => Math.random() - 0.5)
      setOrderSeqState(shuffled)
    } else if (mode === 'repeat') {
      // Only include non-mastered cards in repeat mode (within the current exposed deck)
      const nonMasteredIndices = deck.cards
        .map((c, index) => ({ c, index }))
        .filter(({ c }) => !masteredCards.has(c.id))
        .map(({ index }) => index)
      setOrderSeqState(nonMasteredIndices)
    } else {
      setOrderSeqState([...Array(deck.cards.length).keys()])
    }
    setCurrentIndex(0)
    setResults([])
    // Update global total for real-time progress tracking
    updateTotalCards(deck.id, deck.cards.length)
  }, [mode, deck.cards.length, masteredCards, sessionIndices, deck.id, updateTotalCards, isRestoringSession])

  // Current card derived from order and index on the exposed deck
  const current: Flashcard | null = useMemo(() => {
    const idx = orderSeq[currentIndex]
    return typeof idx === 'number' ? deck.cards[idx] : null
  }, [deck.cards, orderSeq, currentIndex])

  // Derived progress + finished state for UI (relative to the exposed deck)
  const { labelX, labelY, percent, finished } = useMemo(() => {
    if (mode === 'repeat') {
      const total = deck.cards.length
      const mastered = masteredCards.size
      return {
        labelX: `${mastered}`,
        labelY: `${total}`,
        percent: total > 0 ? Math.round((mastered / total) * 100) : 0,
        finished: total > 0 && mastered === total,
      }
    } else {
      const totalCount = orderSeq.length
      // Count only non-null and non-undefined results
      const answeredCount = results.filter(r => r !== undefined && r !== null).length
      return {
        labelX: `${answeredCount}`,
        labelY: `${totalCount}`,
        percent: totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0,
        finished: answeredCount === totalCount,
      }
    }
  }, [mode, deck.cards.length, masteredCards.size, orderSeq.length, results])

  /**
   * next - move to next card; loops across boundaries.
   */
  const next = useCallback(() => {
    if (orderSeq.length === 0) return
    setCurrentIndex((prev) => ((prev + 1) % orderSeq.length))
  }, [orderSeq.length])

  /**
   * prev - move to previous card; loops across boundaries.
   */
  const prev = useCallback(() => {
    if (orderSeq.length === 0) return
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : orderSeq.length - 1))
  }, [orderSeq.length])

  /**
   * answer - record an answer and apply mode-specific effects, then advance.
   * Results are indexed by the current session position (aligned with currentIndex/orderSeq).
   */
  const answer = useCallback(
    (kind: AnswerKind) => {
      setResults((prevResults) => {
        const newResults = [...prevResults]
        newResults[currentIndex] = kind
        return newResults
      })

      // Track real-time progress - mark card as answered (use exposed deck/current)
      if (current) {
        markCardAsAnswered(deck.id, current.id)
      }

      if (mode === 'repeat' && kind === 'juste' && current) {
        setMasteredCardsState((prev) => new Set([...prev, current.id]))
      }

      next()
    },
    [currentIndex, mode, current, next, deck.id, markCardAsAnswered]
  )

  /**
   * reset - reset navigation and results.
   */
  const reset = useCallback(() => {
    setCurrentIndex(0)
    setResults([])
    setMasteredCards(new Set())
  }, [])

  /**
   * restart - restart session; re-shuffle if random.
   */
  const restart = useCallback(() => {
    reset()
    if (mode === 'random') {
      const shuffled = [...Array(deck.cards.length).keys()].sort(() => Math.random() - 0.5)
      setOrderSeqState(shuffled)
    }
  }, [reset, mode, deck.cards.length])

  /**
   * restartFromPosition - restart session from specific position with saved results.
   * Does NOT recreate order sequence - uses the existing one to preserve exact position.
   */
  const restartFromPosition = useCallback(
    (startIndex: number, savedResults: ('juste' | 'revoir' | 'faux')[]) => {
      setCurrentIndex(startIndex)
      setResults(savedResults)
      // Do NOT recreate order sequence - keep the existing one to preserve exact position
      // This ensures the user resumes at the exact same card they left
    },
    []
  )

  /**
   * toggleFavorite - add or remove card from favorites (persisted on base).
   */
  const toggleFavorite = useCallback((id: string) => {
    setFavoriteCards((prev) => {
      const newFavorites = new Set(prev)
      if (newFavorites.has(id)) {
        newFavorites.delete(id)
      } else {
        newFavorites.add(id)
      }
      return newFavorites
    })
  }, [])

  /**
   * updateCard - patch a card by id (on base deck).
   */
  const updateCard = useCallback((id: string, updates: Partial<Flashcard>) => {
    setBaseDeck((prev) => ({
      ...prev,
      cards: prev.cards.map((card) => (card.id === id ? { ...card, ...updates } : card)),
    }))
  }, [])

  /**
   * addCard - push a new card to the end (on base deck).
   */
  const addCard = useCallback((card: Flashcard) => {
    setBaseDeck((prev) => ({
      ...prev,
      cards: [...prev.cards, card],
    }))
  }, [])

  /**
   * deleteCard - remove a card by id (on base deck).
   */
  const deleteCard = useCallback((id: string) => {
    setBaseDeck((prev) => ({
      ...prev,
      cards: prev.cards.filter((card) => card.id !== id),
    }))
  }, [])

  /**
   * deleteMultipleCards - remove multiple cards by ids (on base deck).
   */
  const deleteMultipleCards = useCallback((ids: string[]) => {
    setBaseDeck((prev) => ({
      ...prev,
      cards: prev.cards.filter((card) => !ids.includes(card.id)),
    }))
  }, [])

  /**
   * reorderCards - move a card from index A to B (on base deck).
   */
  const reorderCards = useCallback((fromIndex: number, toIndex: number) => {
    setBaseDeck((prev) => {
      const newCards = [...prev.cards]
      const [movedCard] = newCards.splice(fromIndex, 1)
      newCards.splice(toIndex, 0, movedCard)
      return { ...prev, cards: newCards }
    })
  }, [])

  /**
   * addPendingCard - append card to pending list.
   */
  const addPendingCard = useCallback((card: Flashcard) => {
    setPendingCards((prev) => [...prev, card])
  }, [])

  /**
   * validatePendingCard - move pending card to base deck.
   */
  const validatePendingCard = useCallback(
    (id: string) => {
      setPendingCards((prev) => {
        const cardToValidate = prev.find((card) => card.id === id)
        if (cardToValidate) {
          addCard(cardToValidate)
        }
        return prev.filter((card) => card.id !== id)
      })
    },
    [addCard]
  )

  /**
   * rejectPendingCard - remove card from pending list.
   */
  const rejectPendingCard = useCallback((id: string) => {
    setPendingCards((prev) => prev.filter((card) => card.id !== id))
  }, [])

  /**
   * updatePendingCard - patch a pending card by id.
   */
  const updatePendingCard = useCallback((id: string, updates: Partial<Flashcard>) => {
    setPendingCards((prev) => prev.map((card) => (card.id === id ? { ...card, ...updates } : card)))
  }, [])

  /**
   * replaceDeck - replace entire base deck (used by settings confirmation or deck selection).
   * By default, clears any active session filter so a newly selected deck starts with the full set.
   */
  const replaceDeck = useCallback((newDeck: Deck, options?: { keepSession?: boolean }) => {
    setBaseDeck(newDeck)
    if (!options?.keepSession) {
      setSessionIndices(null)
      setCurrentIndex(0)
      setResults([])
      setMasteredCards(new Set())
    }
  }, [])

  /**
   * replacePendingCards - replace entire pending list.
   */
  const replacePendingCards = useCallback((newPendingCards: Flashcard[]) => {
    setPendingCards(newPendingCards)
  }, [])

  /**
   * isCardFavorite - check if a card is in favorites.
   */
  const isCardFavorite = useCallback(
    (id: string) => {
      return favoriteCards && typeof favoriteCards.has === 'function' ? favoriteCards.has(id) : false
    },
    [favoriteCards]
  )

  /**
   * Visual feedback when a flashcard is added to the base deck.
   */
  const prevCardCountRef = useRef<number>(baseDeck.cards.length)
  useEffect(() => {
    const prev = prevCardCountRef.current
    const curr = baseDeck.cards.length
    if (curr > prev) {
      toast.success('Flashcard sauvegardée')
    }
    prevCardCountRef.current = curr
  }, [baseDeck.cards.length])

  /**
   * startPartialReview - start a temporary session filtering only specific indices of the base deck.
   * Does not modify nor persist the deck; only changes the session view.
   */
  const startPartialReview = useCallback((indices: number[]) => {
    setSessionIndices(indices)
    setCurrentIndex(0)
    setResults([])
    setMasteredCards(new Set())
  }, [])

  /**
   * endPartialReview - clear the temporary session and restore the full deck view.
   */
  const endPartialReview = useCallback(() => {
    setSessionIndices(null)
    setCurrentIndex(0)
    setResults([])
    setMasteredCards(new Set())
  }, [])

  // Persist session progress to storage for dynamic home progress bar
  useEffect(() => {
    try {
      // Ne persister la progression que lorsqu'une session d'étude est active pour ce deck
      const activeStudyDeckId = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('flashcards-active-study') : null
      if (activeStudyDeckId !== deck.id) {
        return
      }

      // Ne pas persister la progression lorsqu'une revue partielle (sessionIndices) est active
      // Car l'accueil ne doit pas afficher la progression d'une revue partielle.
      if (sessionIndices && sessionIndices.length > 0) {
        return
      }

      // Ne pas écraser une restauration explicite (verrou posé par l'écran d'étude)
      const restoreLockRaw = localStorage.getItem('flashcards-session-progress-restore-lock')
      if (restoreLockRaw) {
        try {
          const lockMap = JSON.parse(restoreLockRaw)
          if (lockMap && lockMap[deck.id]) {
            return
          }
        } catch {
          // ignore parse errors
        }
      }

      const answeredCount = results.filter(r => r !== undefined && r !== null).length
      if (deck.cards.length > 0) {
        // Avant de sauvegarder la progression courante, capturer une seule fois
        // l'état précédent pour permettre une restauration en cas de "Quitter sans sauvegarder".
        try {
          const prevKey = 'flashcards-session-progress-prev'
          const prevRaw = localStorage.getItem(prevKey)
          const prevMap: Record<string, any> = prevRaw ? JSON.parse(prevRaw) : {}

          if (!prevMap[deck.id]) {
            // Lire l'entrée actuelle (potentiellement existante avant la session courante)
            const sessionRaw = localStorage.getItem('flashcards-session-progress')
            let currentEntry: any = null
            if (sessionRaw) {
              const currentMap = JSON.parse(sessionRaw)
              currentEntry = currentMap?.[deck.id] ?? null
            }
            // Enregistrer le snapshot précédent (ou null) une seule fois au début
            prevMap[deck.id] = currentEntry
            localStorage.setItem(prevKey, JSON.stringify(prevMap))
          }
        } catch (e) {
          // Pas bloquant si l'instantané ne peut pas être écrit
        }

        // Enregistrer même si 0/total pour refléter une session ouverte mais non répondue
        saveProgress(deck.id, currentIndex, results, deck.cards.length)
      }
    } catch (e) {
      console.error('Error saving session progress:', e)
    }
  }, [deck.id, deck.cards.length, currentIndex, results, saveProgress])

  // Memoize context value to avoid downstream re-renders when nothing changes
  const value: FlashcardsContextType = useMemo(
    () => ({
      deck,
      current,
      currentIndex,
      finished,
      mode,
      results,
      orderSeq,
      pendingCards,
      masteredCards,
      favoriteCards,
      labelX,
      labelY,
      percent,
      setMode,
      setOrderSeq: setOrderSeqState,
      setMasteredCards,
      next,
      prev,
      answer,
      reset,
      restart,
      restartFromPosition,
      updateCard,
      addCard,
      deleteCard,
      deleteMultipleCards,
      reorderCards,
      addPendingCard,
      validatePendingCard,
      rejectPendingCard,
      updatePendingCard,
      replaceDeck,
      replacePendingCards,
      toggleFavorite,
      isCardFavorite,
      startPartialReview,
      endPartialReview,
    }),
    [
      deck,
      current,
      currentIndex,
      finished,
      mode,
      results,
      orderSeq,
      pendingCards,
      masteredCards,
      favoriteCards,
      labelX,
      labelY,
      percent,
      setMasteredCards,
      next,
      prev,
      answer,
      reset,
      restart,
      restartFromPosition,
      updateCard,
      addCard,
      deleteCard,
      deleteMultipleCards,
      reorderCards,
      addPendingCard,
      validatePendingCard,
      rejectPendingCard,
      updatePendingCard,
      replaceDeck,
      replacePendingCards,
      toggleFavorite,
      isCardFavorite,
      startPartialReview,
      endPartialReview,
    ]
  )

  return <FlashcardsContext.Provider value={value}>{children}</FlashcardsContext.Provider>
}

/**
 * Hook to use the FlashcardsContext safely.
 */
export function useFlashcards() {
  const context = useContext(FlashcardsContext)
  if (context === undefined) {
    throw new Error('useFlashcards must be used within a FlashcardsProvider')
  }
  return context
}
