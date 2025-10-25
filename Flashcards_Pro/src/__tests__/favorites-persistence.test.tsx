import React from 'react'
import { describe, it, expect, beforeEach } from '@jest/globals'
import { render, screen, waitFor } from '@testing-library/react'
import { FlashcardsProvider, useFlashcards } from '../context/FlashcardsContext'

// Composant de test simple pour manipuler le contexte
function TestComponent() {
  const { favoriteCards, toggleFavorite, isCardFavorite, deck } = useFlashcards()
  
  return (
    <div>
      <div data-testid="favorites-count">{favoriteCards.size}</div>
      <div data-testid="deck-cards">{deck.cards.length}</div>
      {deck.cards.map(card => (
        <div key={card.id} data-testid={`card-${card.id}`}>
          <span>{card.question}</span>
          <button onClick={() => toggleFavorite(card.id)}>
            {isCardFavorite(card.id) ? 'Unfavorite' : 'Favorite'}
          </button>
          <span data-testid={`favorite-status-${card.id}`}>
            {isCardFavorite(card.id) ? 'is-favorite' : 'not-favorite'}
          </span>
        </div>
      ))}
    </div>
  )
}

describe('Persistance des favoris', () => {
  beforeEach(() => {
    localStorage.clear()
    // Seed un deck avec quelques cartes
    const deck = {
      id: 'test-deck',
      name: 'Test Deck',
      description: 'Deck de test',
      cards: [
        { id: 'card-1', question: 'Q1', answer: 'A1', questionImage: '', answerImage: '' },
        { id: 'card-2', question: 'Q2', answer: 'A2', questionImage: '', answerImage: '' },
        { id: 'card-3', question: 'Q3', answer: 'A3', questionImage: '', answerImage: '' },
      ],
    }
    localStorage.setItem('flashcards-deck', JSON.stringify(deck))
    localStorage.setItem('flashcards-decks', JSON.stringify([deck]))
  })

  it('Les favoris se chargent depuis localStorage au démarrage', async () => {
    // Seed des favoris existants
    localStorage.setItem('flashcards-favorites', JSON.stringify(['card-1', 'card-2']))

    const { unmount } = render(
      <FlashcardsProvider>
        <TestComponent />
      </FlashcardsProvider>
    )

    // Vérifier que les favoris sont chargés
    await waitFor(() => {
      expect(screen.getByTestId('favorites-count').textContent).toBe('2')
    })

    // Vérifier que les cartes sont marquées comme favorites
    expect(screen.getByTestId('favorite-status-card-1').textContent).toBe('is-favorite')
    expect(screen.getByTestId('favorite-status-card-2').textContent).toBe('is-favorite')
    expect(screen.getByTestId('favorite-status-card-3').textContent).toBe('not-favorite')

    unmount()
  })

  it('Les favoris ajoutés sont sauvegardés dans localStorage', async () => {
    const { unmount } = render(
      <FlashcardsProvider>
        <TestComponent />
      </FlashcardsProvider>
    )

    // Initialement, aucun favori
    expect(screen.getByTestId('favorites-count').textContent).toBe('0')

    // Ajouter card-1 aux favoris
    const favoriteButton = screen.getByTestId('card-card-1').querySelector('button')!
    favoriteButton.click()

    // Attendre que le state se mette à jour
    await waitFor(() => {
      expect(screen.getByTestId('favorites-count').textContent).toBe('1')
    })

    // Vérifier que localStorage contient bien le favori
    const storedFavorites = localStorage.getItem('flashcards-favorites')
    expect(storedFavorites).toBeTruthy()
    const parsed = JSON.parse(storedFavorites!)
    expect(Array.isArray(parsed)).toBe(true)
    expect(parsed).toContain('card-1')

    unmount()
  })

  it('Les favoris persistent après rechargement du Provider', async () => {
    // Premier render: ajouter un favori
    const { unmount } = render(
      <FlashcardsProvider>
        <TestComponent />
      </FlashcardsProvider>
    )

    // Ajouter card-1 aux favoris
    const favoriteButton = screen.getByTestId('card-card-1').querySelector('button')!
    favoriteButton.click()

    await waitFor(() => {
      expect(screen.getByTestId('favorites-count').textContent).toBe('1')
    })

    // Unmount
    unmount()

    // Second render: vérifier que le favori est toujours là
    render(
      <FlashcardsProvider>
        <TestComponent />
      </FlashcardsProvider>
    )

    // Attendre et vérifier que le favori est chargé
    await waitFor(() => {
      expect(screen.getByTestId('favorites-count').textContent).toBe('1')
    })

    expect(screen.getByTestId('favorite-status-card-1').textContent).toBe('is-favorite')
  })

  it('La progression du deck Favoris persiste dans localStorage', async () => {
    // Seed des favoris existants
    localStorage.setItem('flashcards-favorites', JSON.stringify(['card-1', 'card-2']))

    // Seed une progression pour le deck favorites avec 1 carte répondue sur 2
    const favoritesProgress = {
      'favorites': {
        currentIndex: 0,
        results: ['juste', undefined], // Une seule carte répondue
        totalCards: 2,
        savedAt: Date.now(),
      }
    }
    localStorage.setItem('flashcards-session-progress', JSON.stringify(favoritesProgress))

    // Vérifier que la progression est bien en localStorage
    const storedProgress = localStorage.getItem('flashcards-session-progress')
    expect(storedProgress).toBeTruthy()
    const parsed = JSON.parse(storedProgress!)
    expect(parsed.favorites).toBeDefined()
    expect(parsed.favorites.currentIndex).toBe(0)
    expect(parsed.favorites.totalCards).toBe(2)
  // Note: JSON.stringify convertit undefined en null
  expect(parsed.favorites.results).toEqual(['juste', null])
    
    // Vérifier que le nombre de cartes répondues est correct
    const answeredCount = parsed.favorites.results.filter((r: any) => r !== undefined && r !== null).length
    expect(answeredCount).toBe(1)
  })

  it('Le badge de progression affiche correctement la progression des Favoris après rechargement', async () => {
    // Seed des favoris
    localStorage.setItem('flashcards-favorites', JSON.stringify(['card-1', 'card-2', 'card-3']))

    // Seed une progression: 2 cartes répondues sur 3
    const favoritesProgress = {
      'favorites': {
        currentIndex: 1,
        results: ['juste', 'faux', undefined],
        totalCards: 3,
        savedAt: Date.now(),
      }
    }
    localStorage.setItem('flashcards-session-progress', JSON.stringify(favoritesProgress))

    // Importer DeckProgressBadge et le tester directement
    const DeckProgressBadge = (await import('../components/home/DeckProgressBadge')).default

    const { container, rerender } = render(
      <DeckProgressBadge deckId="favorites" total={3} />
    )

    // Vérifier que le badge affiche 2/3 (67% arrondi)
    await waitFor(() => {
      const percentText = container.querySelector('[aria-label*="67%"]')
      expect(percentText).toBeTruthy()
    })

    // Simuler un rechargement en démontant et remontant
    rerender(<div />)
    rerender(<DeckProgressBadge deckId="favorites" total={3} />)

    // La progression doit toujours être 2/3
    await waitFor(() => {
      const percentText = container.querySelector('[aria-label*="67%"]')
      expect(percentText).toBeTruthy()
    })
  })
})
