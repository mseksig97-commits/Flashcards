/**
 * Landing - Écran d'accueil listant les sets de flashcards disponibles avec aperçu dépliable.
 * - Affiche chaque set avec titre, description, compte, pourcentage de dernière session et barre de progression.
 * - Inclut un onglet "Favoris" qui agrège toutes les flashcards favorites de tous les decks.
 * - "Voir plus" révèle une liste compacte des flashcards du set (avec miniature + révélation de réponse).
 * - "Démarrer" lance le set sélectionné via onSelect(deck).
 * - "Modifier le set" redirige vers Paramètres > onglet "gérer les Flashcards".
 * - Aucun changement de l'interface d'étude ou du routage.
 */

import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router'
import {
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Heart,
  Pencil,
  Play,
  Plus,
  Edit3,
  Trash2,
  CheckSquare,
  Square,
} from 'lucide-react'
import { clearDeckStats } from '../../utils/deckStats'
import type { Deck, Flashcard, DeckFormData } from '../../types/flashcards'
import { useFlashcards } from '../../context/FlashcardsContext'
import DeckEditModal from './DeckEditModal'
import DeckProgressBadge from './DeckProgressBadge'
import { useDecksManager } from '../../hooks/useDecksManager'
import { decks } from '../../data/decks'

import { toast } from 'sonner'

/** Props pour le composant Landing */
interface LandingProps {
  /** Decks disponibles à choisir */
  decks: Deck[]
  /** Gestionnaire lorsqu'un deck est sélectionné */
  onSelect: (deck: Deck) => void
}

/** Barre de progression avec codage couleur basé sur la performance */
function ProgressBar({ value, type = 'score' }: { value: number; type?: 'score' | 'progress' }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  
  // Déterminer la couleur basée sur le pourcentage et le type
  let colorClass = 'bg-blue-500' // Par défaut pour la progression
  if (type === 'score') {
    // Couleurs de score (rouge, jaune, vert)
    if (clamped >= 70) {
      colorClass = 'bg-green-600'
    } else if (clamped >= 40) {
      colorClass = 'bg-yellow-500'
    } else {
      colorClass = 'bg-red-500'
    }
  } else {
    // Couleurs de progression (nuances de bleu)
    if (clamped >= 80) {
      colorClass = 'bg-blue-600'
    } else if (clamped >= 50) {
      colorClass = 'bg-blue-500'
    } else {
      colorClass = 'bg-blue-400'
    }
  }

  const label = type === 'score' ? 'Score de la dernière session' : 'Progression des cartes vues'
  
  return (
    <div
      className="h-2 w-full bg-slate-200 rounded-full overflow-hidden"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={label}
      title={`${clamped}%`}
    >
      <div 
        className={`h-full transition-all duration-500 ${colorClass}`} 
        style={{ width: `${clamped}%` }} 
      />
    </div>
  )
}

/** Retourne la description du deck telle que saisie par l'utilisateur */
function deckDescription(deck: Deck) {
  return (deck.description ?? '').trim()
}

/** Lit en sécurité le pourcentage de bonnes réponses de la dernière session */
function getStoredPercent(deckId: string): number {
  try {
    const rawResults = localStorage.getItem('flashcards-results')
    if (!rawResults) return 0
    
    const results: Record<string, number> = JSON.parse(rawResults)
    return results[deckId] || 0
  } catch {
    return 0
  }
}

/**
 * Hook personnalisé pour écouter les changements de localStorage
 */
function useLocalStorageListener() {
  const [updateCount, setUpdateCount] = useState(0)

  useEffect(() => {
    const handleStorageChange = () => {
      setUpdateCount(prev => prev + 1)
    }

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('flashcards-updated', handleStorageChange)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('flashcards-updated', handleStorageChange)
    }
  }, [])

  return updateCount
}

/**
 * Composant Landing - Construit l'interface de la page d'accueil.
 */
export default function Landing({ onSelect }: LandingProps) {
  const navigate = useNavigate()
  const { favoriteCards, toggleFavorite, isCardFavorite, replaceDeck } = useFlashcards()
  
  // Utiliser le gestionnaire centralisé des decks
  const { 
    decks: allDecks, 
    isLoading, 
    createDeck, 
    updateDeck, 
    deleteDeck, 
    deleteDecks,
    reloadDecks 
  } = useDecksManager(decks)

  const [openDeckId, setOpenDeckId] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null)
  const [selectedDecks, setSelectedDecks] = useState<Set<string>>(new Set())
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Forcer le re-rendu quand localStorage change
  const [updateCount, setUpdateCount] = useState(0)
  const location = useLocation()

  // Nettoyer automatiquement les decks temporaires au chargement
  useEffect(() => {
    // Nettoyage réduit: ne retirer que d'anciens decks système obsolètes dont l'id contient "default"
    // Ne jamais supprimer en fonction du nom (ex: "Test") pour ne pas supprimer des decks légitimes.
    try {
      const storedDecks = localStorage.getItem('flashcards-decks')
      if (storedDecks) {
        const parsed = JSON.parse(storedDecks)
        if (Array.isArray(parsed)) {
          const hasLegacyDefaults = parsed.some((d: any) => typeof d?.id === 'string' && d.id.includes('default'))
          if (hasLegacyDefaults) {
            const cleaned = parsed.filter((d: any) => !(typeof d?.id === 'string' && d.id.includes('default')))
            localStorage.setItem('flashcards-decks', JSON.stringify(cleaned))
            window.dispatchEvent(new Event('flashcards-updated'))
          }
        }
      }
    } catch (error) {
      console.error('Erreur lors du nettoyage automatique:', error)
    }
  }, [])

  // Écouter les changements de localStorage
  useEffect(() => {
    const handleStorageChange = () => {
      setUpdateCount(prev => prev + 1)
    }

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('flashcards-updated', handleStorageChange)
    
    // Écouter également les changements de decks
    const handleDecksChange = () => {
      setUpdateCount(prev => prev + 1)
    }
    
    window.addEventListener('decks-updated', handleDecksChange)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('flashcards-updated', handleStorageChange)
      window.removeEventListener('decks-updated', handleDecksChange)
    }
  }, [])

  /** Créer le deck favoris qui agrège toutes les cartes favorites */
  const favoritesDeck: Deck = useMemo(() => {
    const allCards: Flashcard[] = allDecks.flatMap(deck => deck.cards)
    const favoriteCardsList = allCards.filter(card => isCardFavorite(card.id))
    
    return {
      id: 'favorites',
      name: 'Favoris',
      description: 'Vos flashcards favorites',
      cards: favoriteCardsList,
    }
  }, [allDecks, isCardFavorite, favoriteCards])

  /** Nettoyer la progression du deck Favoris quand il est vide */
  useEffect(() => {
    if (favoritesDeck.cards.length === 0) {
      try {
        // Nettoyer flashcards-session-progress
        const sessionRaw = localStorage.getItem('flashcards-session-progress')
        if (sessionRaw) {
          const map = JSON.parse(sessionRaw)
          if (map?.favorites) {
            delete map.favorites
            localStorage.setItem('flashcards-session-progress', JSON.stringify(map))
          }
        }
        
        // Nettoyer flashcards-progress
        const globalRaw = localStorage.getItem('flashcards-progress')
        if (globalRaw) {
          const arr = JSON.parse(globalRaw)
          if (Array.isArray(arr)) {
            const filtered = arr.filter((x: any) => x.deckId !== 'favorites')
            localStorage.setItem('flashcards-progress', JSON.stringify(filtered))
          }
        }
        
        // Nettoyer flashcards-deck-progress
        const deckProgressRaw = localStorage.getItem('flashcards-deck-progress')
        if (deckProgressRaw) {
          const deckProgressMap = JSON.parse(deckProgressRaw)
          if (deckProgressMap?.favorites) {
            delete deckProgressMap.favorites
            localStorage.setItem('flashcards-deck-progress', JSON.stringify(deckProgressMap))
          }
        }
        
        // Nettoyer les statistiques de complétion
        clearDeckStats('favorites')
        
        // Déclencher un événement pour forcer le re-rendu
        window.dispatchEvent(new Event('flashcards-updated'))
      } catch (error) {
        console.error('Erreur lors du nettoyage de la progression des favoris:', error)
      }
    }
  }, [favoritesDeck.cards.length])

  /** Combiner les decks réguliers avec le deck favoris */
  const displayDecks = useMemo(() => {
    // Filtrer d'abord tous les decks "favoris" existants
    const regularDecks = allDecks.filter(deck => deck.id !== 'favorites');
    // Ajouter notre unique deck favoris au début
    return [favoritesDeck, ...regularDecks];
  }, [allDecks, favoritesDeck])

  /** Pré-calculer les métadonnées (count + percent) pour chaque deck - réactif aux changements localStorage */
  const metas = useMemo(
    () =>
      Object.fromEntries(
        displayDecks.map((d) => [
          d.id,
          { 
            count: d.cards.length, 
            percent: getStoredPercent(d.id),
          },
        ])
      ),
    [displayDecks, updateCount]
  )

  /** Basculer le panneau de détails pour un deck id */
  const toggleDeck = (id: string) => {
    setOpenDeckId((prev) => (prev === id ? null : id))
  }

  /** Basculer l'état de révélation de réponse pour une carte id */
  const toggleReveal = (cardId: string) => {
    setRevealed((prev) => ({ ...prev, [cardId]: !prev[cardId] }))
  }

  /** Naviguer vers l'onglet de gestion des paramètres pour un deck spécifique */
  const goToManage = (deck: Deck) => {
    // Sélectionner le deck dans le contexte avant de naviguer
    replaceDeck(deck)
    navigate('/settings#manage')
  }

  /** Naviguer directement vers l'onglet de création de flashcards pour un deck spécifique */
  const goToCreate = (deck: Deck) => {
    replaceDeck(deck)
    navigate('/settings#create')
  }

  /** Ouvrir le modal d'édition pour un deck */
  const handleEditDeck = (deck: Deck) => {
    setEditingDeck(deck)
    setEditModalOpen(true)
  }

  /** Ouvrir le modal de création pour un nouveau deck */
  const handleCreateDeck = () => {
    setCreateModalOpen(true)
  }

  /** Sauvegarder les modifications de deck */
  const handleSaveEdit = async (deckData: DeckFormData) => {
    if (editingDeck) {
      try {
        await updateDeck(editingDeck.id, deckData)
        setEditModalOpen(false)
        setEditingDeck(null)
      } catch (error) {
        // L'erreur est déjà gérée dans le hook useDecksManager
      }
    }
  }

  /** Créer un nouveau deck */
  const handleSaveCreate = async (deckData: DeckFormData) => {
    try {
      const created = await createDeck(deckData)
      setCreateModalOpen(false)
      // Remplacer immédiatement le deck courant par celui tout juste créé
      if (created) replaceDeck(created)
    } catch (error) {
      // L'erreur est déjà gérée dans le hook useDecksManager
    }
  }

  /** Fermer les modals */
  const closeModals = () => {
    setEditModalOpen(false)
    setCreateModalOpen(false)
    setEditingDeck(null)
  }

  /** Basculer le mode sélection */
  const toggleSelectionMode = () => {
    setIsSelectionMode(prev => !prev)
    setSelectedDecks(new Set())
  }

  /** Basculer la sélection d'un deck */
  const toggleDeckSelection = (deckId: string) => {
    setSelectedDecks(prev => {
      const newSet = new Set(prev)
      if (newSet.has(deckId)) {
        newSet.delete(deckId)
      } else {
        newSet.add(deckId)
      }
      return newSet
    })
  }

  /** Sélectionner tous les decks */
  const selectAllDecks = () => {
    const allDeckIds = allDecks.map(deck => deck.id)
    setSelectedDecks(new Set(allDeckIds))
  }

  /** Désélectionner tous les decks */
  const deselectAllDecks = () => {
    setSelectedDecks(new Set())
  }

  /** Supprimer les decks sélectionnés */
  const handleDeleteSelectedDecks = async () => {
    if (selectedDecks.size === 0) return
    
    const deckNames = allDecks
      .filter(deck => selectedDecks.has(deck.id))
      .map(deck => deck.name)
      .join(', ')
    
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer les sets suivants ?\n${deckNames}`)) {
      setIsDeleting(true)
      try {
        await deleteDecks(Array.from(selectedDecks))
        setSelectedDecks(new Set())
        setIsSelectionMode(false)
      } catch (error) {
        // L'erreur est déjà gérée dans le hook useDecksManager
      } finally {
        setIsDeleting(false)
      }
    }
  }

  /** Supprimer un seul deck */
  const handleDeleteDeck = async (deck: Deck) => {
    // Empêcher la suppression du deck système Favoris
    if (deck.id === 'favorites') {
      toast.error('Le deck Favoris ne peut pas être supprimé')
      return
    }

    if (window.confirm(`Êtes-vous sûr de vouloir supprimer le set "${deck.name}" ?`)) {
      setIsDeleting(true)
      try {
        await deleteDeck(deck.id)
      } catch (error) {
        // L'erreur est déjà gérée dans le hook useDecksManager
      } finally {
        setIsDeleting(false)
      }
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 flex items-center justify-center p-4 sm:p-6">
      <section
        aria-labelledby="landing-title"
        className="w-full max-w-5xl bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl shadow-xl p-4 sm:p-6 md:p-8"
      >
        <header className="mb-4 sm:mb-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h1
                id="landing-title"
                className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900"
              >
                Accueil
              </h1>
              <p className="mt-1 sm:mt-2 text-slate-600">
                Sélectionnez un set de flashcards pour commencer ou affichez un
                aperçu détaillé.
              </p>
            </div>
            <div className="flex gap-2">
              {isSelectionMode ? (
                <>
                  <button
                    onClick={selectAllDecks}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors text-sm"
                    type="button"
                    disabled={isDeleting}
                  >
                    Tout sélectionner
                  </button>
                  <button
                    onClick={handleDeleteSelectedDecks}
                    disabled={selectedDecks.size === 0 || isDeleting}
                    className="px-3 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm flex items-center gap-2"
                    type="button"
                  >
                    {isDeleting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Suppression...
                      </>
                    ) : (
                      `Supprimer (${selectedDecks.size})`
                    )}
                  </button>
                  <button
                    onClick={toggleSelectionMode}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors text-sm"
                    type="button"
                    disabled={isDeleting}
                  >
                    Annuler
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={toggleSelectionMode}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors text-sm"
                    type="button"
                  >
                    Sélectionner
                  </button>
                  <button
                    onClick={handleCreateDeck}
                    className="ml-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 shadow transition-colors"
                    type="button"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">Créer un set</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        {isLoading && allDecks.length === 0 ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="space-y-4">
            {displayDecks.map((deck) => {
              const meta =
                metas[deck.id] ??
                {
                  count: deck.cards.length,
                  percent: 0,
                  progress: { viewed: 0, total: deck.cards.length, percentage: 0 },
                }
              const { count, percent } = meta
              const isOpen = openDeckId === deck.id
              const description = deckDescription(deck)
              const isSelected = selectedDecks.has(deck.id)
              const isFavorites = deck.id === 'favorites'

              return (
                <article
                  key={deck.id}
                  aria-labelledby={`deck-${deck.id}-title`}
                  className={`rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow ${
                    isSelected ? 'ring-2 ring-blue-500 ring-offset-2' : ''
                  }`}
                >
                  {/* Ligne du haut */}
                  <div className="p-4 md:p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    {/* Case à cocher de sélection (uniquement pour les decks réguliers) */}
                    {isSelectionMode && !isFavorites && (
                      <div className="flex-shrink-0">
                        <button
                          onClick={() => toggleDeckSelection(deck.id)}
                          className="w-6 h-6 rounded border border-slate-300 flex items-center justify-center hover:bg-slate-50 transition-colors"
                          type="button"
                          aria-label={isSelected ? "Désélectionner" : "Sélectionner"}
                          disabled={isDeleting}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                      </div>
                    )}

                    {/* Titre + description + score */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-4 mb-2">
                        <div className="flex items-center gap-2">
                          <h2
                            id={`deck-${deck.id}-title`}
                            className="text-lg sm:text-xl font-semibold text-slate-900"
                          >
                            {deck.name}
                          </h2>
                          {/* Bouton d'édition de deck - visible uniquement si le set contient des cartes */}
                          {!isFavorites && !isSelectionMode && deck.cards.length > 0 && (
                            <button
                              onClick={() => handleEditDeck(deck)}
                              aria-label="Renommer le set"
                              title="Renommer le set"
                              className="inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              type="button"
                              disabled={isLoading}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          )}
                          {/* Bouton de suppression de deck - caché pour les favoris, en mode sélection et pour le deck système Favoris */}
                          {!isFavorites && !isSelectionMode && deck.id !== 'favorites' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation() // Empêcher la propagation de l'événement
                                handleDeleteDeck(deck)
                              }}
                              aria-label="Supprimer le set"
                              title="Supprimer le set"
                              className="inline-flex items-center justify-center w-6 h-6 rounded-md text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                              type="button"
                              disabled={isDeleting || isLoading}
                            >
                              {isDeleting ? (
                                <div className="w-3 h-3 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                        
                        {/* Badge de score - réduit de moitié à nouveau */}
                        <div 
                          className={`inline-flex items-center justify-center px-2 py-1 rounded-md text-sm font-medium border min-w-[45px] ${
                            percent >= 80 ? 'bg-green-100 text-green-800 border-green-300' :
                            percent >= 50 ? 'bg-orange-100 text-orange-800 border-orange-300' :
                            'bg-red-100 text-red-800 border-red-300'
                          }`}
                          title={`${percent}% de réponses justes lors de la dernière session`}
                          aria-label={`${percent}% de réponses justes`}
                        >
                          {percent}%
                        </div>
                      </div>
                      {description && (
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          {description}
                        </p>
                      )}
                      {/* Indicateur de progression de session toujours visible, à contraste élevé */}
                      <DeckProgressBadge deckId={deck.id} total={deck.cards.length} className="mt-3" />
                    </div>

                    {/* Métadonnées : compte + progression + actions */}
                    <div className="flex items-center gap-4 flex-wrap">
                      {/* Pastille "5 cartes" */}
                      <span
                        className="inline-flex items-center gap-2 text-sm px-3 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-700"
                        title={`${count} cartes`}
                        aria-label={`${count} cartes`}
                      >
                        <span className="font-medium">{count}</span>
                        <span>cartes</span>
                      </span>

                      {/* Bouton de gestion des flashcards - caché pour les favoris et en mode sélection */}
                      {!isFavorites && !isSelectionMode && deck.cards.length > 0 && (
                        <button
                          onClick={() => goToManage(deck)}
                          aria-label="Gérer les flashcards"
                          title="Gérer les flashcards"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                          type="button"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Actions : Voir plus / Démarrer */}
                    {!isSelectionMode && (
                      <div className="flex items-center gap-2 sm:gap-3">
                        <button
                          onClick={() => toggleDeck(deck.id)}
                          aria-expanded={isOpen}
                          aria-controls={`deck-${deck.id}-content`}
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                          type="button"
                        >
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-slate-200 bg-white">
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </span>
                          <span>{isOpen ? 'Voir moins' : 'Voir plus'}</span>
                        </button>
                        {deck.cards.length > 0 ? (
                          <button
                            onClick={() => onSelect(deck)}
                            aria-label={`Démarrer le set ${deck.name}`}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 shadow"
                            type="button"
                          >
                            <Play className="w-4 h-4" />
                            <span>Démarrer</span>
                          </button>
                        ) : (
                          !isFavorites && (
                            <button
                              onClick={() => goToCreate(deck)}
                              aria-label={`Créer des flashcards pour ${deck.name}`}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 shadow"
                              type="button"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Créer des flashcards</span>
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {/* Liste dépliable */}
                  {isOpen && !isSelectionMode && (
                    <div
                      id={`deck-${deck.id}-content`}
                      className="border-t border-slate-200 bg-slate-50/60"
                    >
                      <ul className="divide-y divide-slate-200">
                        {deck.cards.map((card, idx) => {
                          const isFirst = idx === 0
                          const isRevealed = !!revealed[card.id]
                          const thumb =
                            card.answerImage ||
                            card.questionImage ||
                            'https://pub-cdn.sider.ai/u/U024HZYZWEG/web-coder/68ef20feb6c48f161d365913/resource/25ab3b43-088e-4a08-8452-0ce9f9a56684.jpg'

                          return (
                            <li key={card.id}>
                              <div
                                className={[
                                  'flex items-center gap-3 sm:gap-4 p-3 sm:p-4',
                                  isFirst
                                    ? 'bg-blue-50 border border-blue-200 rounded-lg mx-3 my-2'
                                    : 'bg-white',
                                ].join(' ')}
                              >
                                {/* Bulle numéro */}
                                <div className="flex-shrink-0">
                                  <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-sm font-semibold">
                                    {idx + 1}
                                  </div>
                                </div>

                                {/* Question + révélation */}
                                <button
                                  className="flex-1 text-left"
                                  onClick={() => toggleReveal(card.id)}
                                  aria-expanded={isRevealed}
                                  aria-controls={`ans-${card.id}`}
                                  title={
                                    isRevealed
                                      ? 'Cliquer pour masquer la réponse'
                                      : 'Cliquer pour révéler la réponse'
                                  }
                                >
                                  <p className="font-medium text-blue-700">
                                    {card.question}
                                  </p>
                                  {!isRevealed ? (
                                    <p className="text-sm text-slate-500">
                                      Cliquer pour révéler la réponse…
                                    </p>
                                  ) : (
                                    <p
                                      id={`ans-${card.id}`}
                                      className="mt-1 text-sm text-slate-700"
                                    >
                                      {card.answer}
                                    </p>
                                  )}
                                </button>

                                {/* Miniature */}
                                <div className="hidden sm:block">
                                  <img
                                    src={thumb}
                                    alt=""
                                    className="w-14 h-14 rounded-md object-cover border border-slate-200"
                                  />
                                </div>

                                {/* Bouton favori */}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    toggleFavorite(card.id)
                                  }}
                                  className={`ml-auto inline-flex items-center justify-center w-9 h-9 rounded-full border border-slate-200 bg-white ${
                                    isCardFavorite(card.id) 
                                      ? 'text-rose-500 bg-rose-50 border-rose-200' 
                                      : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50'
                                  } transition-colors`}
                                  title={isCardFavorite(card.id) ? "Retirer des favoris" : "Ajouter aux favoris"}
                                  aria-label={isCardFavorite(card.id) ? "Retirer des favoris" : "Ajouter aux favoris"}
                                  type="button"
                                >
                                  <Heart className="w-4 h-4" fill={isCardFavorite(card.id) ? "currentColor" : "none"} />
                                </button>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Modal d'édition de Deck */}
      <DeckEditModal
        deck={editingDeck}
        isOpen={editModalOpen}
        onClose={closeModals}
        onSave={handleSaveEdit}
        title="Modifier le set"
      />

      {/* Modal de création de Deck */}
      <DeckEditModal
        deck={null}
        isOpen={createModalOpen}
        onClose={closeModals}
        onSave={handleSaveCreate}
        title="Nouveau set"
      />
    </main>
  )
}