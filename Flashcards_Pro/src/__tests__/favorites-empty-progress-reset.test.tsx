import React from 'react'
import { describe, it, expect, beforeEach } from '@jest/globals'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { FlashcardsProvider, useFlashcards } from '../context/FlashcardsContext'
import Landing from '../components/home/Landing'

// Petit helper pour vider tous les favoris via le contexte
function ClearFavoritesButton() {
  const { favoriteCards, toggleFavorite } = useFlashcards()
  const handleClear = () => {
    // Supprimer chaque favori actuellement présent
    Array.from(favoriteCards).forEach((id) => toggleFavorite(id))
  }
  return (
    <button data-testid="clear-favorites" onClick={handleClear}>
      Clear Favorites
    </button>
  )
}

// Helper pour afficher un DeckProgressBadge après nettoyage
function ProgressBadgeWrapper({ total }: { total: number }) {
  const [Comp, setComp] = React.useState<any>(null)
  React.useEffect(() => {
    import('../components/home/DeckProgressBadge').then((m) => setComp(() => m.default))
  }, [])
  if (!Comp) return null
  return <Comp deckId="favorites" total={total} />
}

describe('Nettoyage de la progression lorsque Favoris est vide', () => {
  beforeEach(() => {
    localStorage.clear()

    // Seed un deck avec 3 cartes
    const deck = {
      id: 'test-deck',
      name: 'Test Deck',
      description: 'Deck de test',
      cards: [
        { id: 'c1', question: 'Q1', answer: 'A1', questionImage: '', answerImage: '' },
        { id: 'c2', question: 'Q2', answer: 'A2', questionImage: '', answerImage: '' },
        { id: 'c3', question: 'Q3', answer: 'A3', questionImage: '', answerImage: '' },
      ],
    }
    localStorage.setItem('flashcards-deck', JSON.stringify(deck))
    localStorage.setItem('flashcards-decks', JSON.stringify([deck]))

    // Favoris: c1 et c2
    localStorage.setItem('flashcards-favorites', JSON.stringify(['c1', 'c2']))

    // Progression enregistrée pour le deck "favorites": 1/2
    const favoritesProgress = {
      favorites: {
        currentIndex: 0,
        results: ['juste', undefined],
        totalCards: 2,
        savedAt: Date.now(),
      },
    }
    localStorage.setItem('flashcards-session-progress', JSON.stringify(favoritesProgress))

    // Résumé global
    localStorage.setItem(
      'flashcards-progress',
      JSON.stringify([{ deckId: 'favorites', viewed: 1, total: 2 }])
    )

    // Simuler une entrée de deck-progress
    localStorage.setItem(
      'flashcards-deck-progress',
      JSON.stringify({ favorites: { answeredCardIds: ['c1'], totalCards: 2, lastUpdated: Date.now() } })
    )
  })

  it('supprime la progression persistée pour "favorites" lorsque le set devient vide et affiche 0%', async () => {
    const onSelect = () => {}

    // Vérifier qu'une entrée globale pour favorites existe AVANT le rendu
    const seededGlobal = JSON.parse(localStorage.getItem('flashcards-progress') || '[]')
    expect(Array.isArray(seededGlobal)).toBe(true)
    expect(seededGlobal.find((e: any) => e.deckId === 'favorites')).toBeDefined()

    const { rerender, container } = render(
      <MemoryRouter>
        <FlashcardsProvider>
          <Landing decks={[]} onSelect={onSelect} />
          <ClearFavoritesButton />
          {/* Avant vidage, total=2 */}
          <ProgressBadgeWrapper total={2} />
        </FlashcardsProvider>
      </MemoryRouter>
    )

    // Vider tous les favoris en utilisant le contexte (ce qui mettra à jour l'état et déclenchera l'effet dans Landing)
    fireEvent.click(screen.getByTestId('clear-favorites'))

    // Attendre que Landing exécute le nettoyage des clés et déclenche l'événement de rafraîchissement
    await waitFor(() => {
      const afterSessionRaw = localStorage.getItem('flashcards-session-progress')
      const afterGlobalRaw = localStorage.getItem('flashcards-progress')
      const afterDeckProgRaw = localStorage.getItem('flashcards-deck-progress')

      const afterSession = afterSessionRaw ? JSON.parse(afterSessionRaw) : {}
      const afterGlobal = afterGlobalRaw ? JSON.parse(afterGlobalRaw) : []
      const afterDeckProg = afterDeckProgRaw ? JSON.parse(afterDeckProgRaw) : {}

      // Entrées favorites supprimées
      expect(afterSession.favorites).toBeUndefined()
      expect(Array.isArray(afterGlobal) && afterGlobal.find((e: any) => e.deckId === 'favorites')).toBeUndefined()
      expect(afterDeckProg.favorites).toBeUndefined()
    })

    // Rerender le badge avec total=0 -> doit afficher 0%
    rerender(
      <MemoryRouter>
        <FlashcardsProvider>
          <ProgressBadgeWrapper total={0} />
        </FlashcardsProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      const badge = container.querySelector('[aria-label^="Progression"]')
      expect(badge).toBeTruthy()
      // aria-valuenow à 0
      const bar = container.querySelector('[role="progressbar"]') as HTMLElement | null
      expect(bar).toBeTruthy()
      if (bar) {
        expect(Number(bar.getAttribute('aria-valuenow'))).toBe(0)
      }
    })
  })
})
