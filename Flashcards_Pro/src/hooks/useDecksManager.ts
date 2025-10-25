/**
 * Hook personnalisé pour la gestion centralisée des decks
 * Fournit une interface cohérente pour toutes les opérations sur les decks
 */

import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import type { Deck, DeckFormData } from '../types/flashcards'

/**
 * Interface pour le gestionnaire de decks
 */
interface DecksManager {
  /** Liste des decks */
  decks: Deck[]
  /** Chargement en cours */
  isLoading: boolean
  /** Erreur éventuelle */
  error: string | null
  /** Créer un nouveau deck et le retourner */
  createDeck: (deckData: DeckFormData) => Promise<Deck>
  /** Mettre à jour un deck existant */
  updateDeck: (deckId: string, deckData: DeckFormData) => Promise<void>
  /** Supprimer un deck */
  deleteDeck: (deckId: string) => Promise<void>
  /** Supprimer plusieurs decks */
  deleteDecks: (deckIds: string[]) => Promise<void>
  /** Recharger les decks */
  reloadDecks: () => Promise<void>
}

/**
 * Hook pour la gestion centralisée des decks
 * Garantit la cohérence entre l'interface et le stockage local
 */
export function useDecksManager(initialDecks: Deck[]): DecksManager {
  const [decks, setDecks] = useState<Deck[]>(initialDecks)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * Charger les decks depuis le localStorage
   */
  const loadDecks = useCallback(async (): Promise<Deck[]> => {
    try {
      const stored = localStorage.getItem('flashcards-decks')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          // S'assurer qu'il n'y a qu'un seul deck favoris
          const regularDecks = parsed.filter(deck => deck.id !== 'favorites');
          return regularDecks;
        }
      }
      // Fallback vers les decks initiaux seulement si le localStorage n'existe pas
      return initialDecks.filter(deck => deck.id !== 'favorites');
    } catch (err) {
      console.error('Erreur lors du chargement des decks:', err)
      setError('Erreur lors du chargement des decks')
      return []
    }
  }, [initialDecks])

  /**
   * Sauvegarder les decks dans le localStorage
   */
  const saveDecks = useCallback(async (decksToSave: Deck[]): Promise<void> => {
    try {
      // Filtrer le deck favoris avant la sauvegarde
      const decksToStore = decksToSave.filter(deck => deck.id !== 'favorites');
      localStorage.setItem('flashcards-decks', JSON.stringify(decksToStore))
      // Déclencher un événement pour synchroniser tous les composants
      window.dispatchEvent(new Event('flashcards-updated'))
    } catch (err) {
      console.error('Erreur lors de la sauvegarde des decks:', err)
      setError('Erreur lors de la sauvegarde des decks')
      throw err
    }
  }, [])

  /**
   * Initialiser les decks au chargement
   */
  useEffect(() => {
    const initializeDecks = async () => {
      setIsLoading(true)
      try {
  const loadedDecks = await loadDecks()
        setDecks(loadedDecks)
        setError(null)
      } catch (err) {
        setError('Impossible de charger les decks')
      } finally {
        setIsLoading(false)
      }
    }

    initializeDecks()
  }, [loadDecks])

  /**
   * Écouter les événements de synchronisation
   */
  useEffect(() => {
    const handleStorageUpdate = () => {
      loadDecks().then(loadedDecks => {
        setDecks(loadedDecks)
      })
    }

    window.addEventListener('flashcards-updated', handleStorageUpdate)
    window.addEventListener('storage', handleStorageUpdate)

    return () => {
      window.removeEventListener('flashcards-updated', handleStorageUpdate)
      window.removeEventListener('storage', handleStorageUpdate)
    }
  }, [loadDecks])

  /**
   * Créer un nouveau deck
   */
  const createDeck = useCallback(async (deckData: DeckFormData): Promise<Deck> => {
    setIsLoading(true)
    setError(null)
    
    try {
      // Validation des données
      if (!deckData.name?.trim()) {
        throw new Error('Le nom du deck est requis')
      }

      // Vérifier les doublons
      const isDuplicate = decks.some(deck => 
        deck.name.toLowerCase() === deckData.name.toLowerCase().trim()
      )
      
      if (isDuplicate) {
        throw new Error('Un deck avec ce nom existe déjà')
      }

      const newDeck: Deck = {
        id: `deck-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: deckData.name.trim(),
        description: deckData.description?.trim() || '',
        cards: []
      }

      const updatedDecks = [...decks, newDeck]
      setDecks(updatedDecks)
      await saveDecks(updatedDecks)
      
      toast.success('Nouveau deck créé avec succès')
      return newDeck
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création du deck'
      setError(errorMessage)
      toast.error(errorMessage)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [decks, saveDecks])

  /**
   * Mettre à jour un deck existant
   */
  const updateDeck = useCallback(async (deckId: string, deckData: DeckFormData): Promise<void> => {
    setIsLoading(true)
    setError(null)
    
    try {
      if (!deckData.name?.trim()) {
        throw new Error('Le nom du deck est requis')
      }

      const updatedDecks = decks.map(deck =>
        deck.id === deckId
          ? { ...deck, ...deckData }
          : deck
      )

      setDecks(updatedDecks)
      await saveDecks(updatedDecks)
      
      toast.success('Deck mis à jour avec succès')
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour du deck'
      setError(errorMessage)
      toast.error(errorMessage)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [decks, saveDecks])

  /**
   * Supprimer un deck
   */
  const deleteDeck = useCallback(async (deckId: string): Promise<void> => {
    setIsLoading(true)
    setError(null)
    
    try {
      const deckToDelete = decks.find(deck => deck.id === deckId)
      if (!deckToDelete) {
        throw new Error('Deck non trouvé')
      }

      // Empêcher la suppression du deck système Favoris
      if (deckId === 'favorites') {
        throw new Error('Le deck Favoris ne peut pas être supprimé')
      }

      // Supprimer immédiatement le deck de l'état local
      const updatedDecks = decks.filter(deck => deck.id !== deckId)
      setDecks(updatedDecks)
      
      // Sauvegarder dans le localStorage
      await saveDecks(updatedDecks)
      
      // Forcer une mise à jour immédiate de l'interface
      window.dispatchEvent(new Event('flashcards-updated'))
      window.dispatchEvent(new Event('storage'))
      
      toast.success(`Deck "${deckToDelete.name}" supprimé avec succès`)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression du deck'
      setError(errorMessage)
      toast.error(errorMessage)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [decks, saveDecks])

  /**
   * Supprimer plusieurs decks
   */
  const deleteDecks = useCallback(async (deckIds: string[]): Promise<void> => {
    if (deckIds.length === 0) return

    setIsLoading(true)
    setError(null)
    
    try {
      const updatedDecks = decks.filter(deck => !deckIds.includes(deck.id))
      setDecks(updatedDecks)
      await saveDecks(updatedDecks)
      
      toast.success(`${deckIds.length} deck(s) supprimé(s) avec succès`)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression des decks'
      setError(errorMessage)
      toast.error(errorMessage)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [decks, saveDecks])

  /**
   * Recharger les decks
   */
  const reloadDecks = useCallback(async (): Promise<void> => {
    setIsLoading(true)
    try {
      const loadedDecks = await loadDecks()
      setDecks(loadedDecks)
      setError(null)
    } catch (err) {
      setError('Erreur lors du rechargement des decks')
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [loadDecks])

  return {
    decks,
    isLoading,
    error,
    createDeck,
    updateDeck,
    deleteDeck,
    deleteDecks,
    reloadDecks
  }
}