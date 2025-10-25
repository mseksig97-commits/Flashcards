import React from 'react'
import { render, screen, act } from '@testing-library/react'
import { FlashcardsProvider, useFlashcards } from '../context/FlashcardsContext'

// Mock localStorage for isolation
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString() },
    clear: () => { store = {} },
    removeItem: (key: string) => { delete store[key] },
  }
})()

Object.defineProperty(window, 'localStorage', { value: localStorageMock })

function DeckInfo() {
  const { deck } = useFlashcards()
  return (
    <div>
      <div data-testid="deck-id">{deck.id}</div>
      <div data-testid="deck-name">{deck.name}</div>
    </div>
  )
}

describe('Suppression de deck persistante', () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  test('Le deck supprimé ne réapparaît pas et le contexte bascule vers un deck vide', async () => {
    // Préparer un deck courant et une liste de decks contenant ce deck
    const current = { id: 'deck-1', name: 'Deck A', description: '', cards: [] }
    localStorageMock.setItem('flashcards-deck', JSON.stringify(current))
    localStorageMock.setItem('flashcards-decks', JSON.stringify([current]))

    render(
      <FlashcardsProvider>
        <DeckInfo />
      </FlashcardsProvider>
    )

    // Vérifier l'état initial
    expect(screen.getByTestId('deck-id').textContent).toBe('deck-1')

    // Supprimer le deck de la liste persistée et notifier
    await act(async () => {
      localStorageMock.setItem('flashcards-decks', JSON.stringify([]))
      window.dispatchEvent(new Event('flashcards-updated'))
    })

    // Le contexte doit remplacer le deck courant par un deck neutre
    const newId = screen.getByTestId('deck-id').textContent || ''
    expect(newId).not.toBe('deck-1')

    // Et la liste des decks ne doit pas être ré-hydratée avec l'ancien deck
    const storedDecks = JSON.parse(localStorageMock.getItem('flashcards-decks') || '[]')
    const resurrected = storedDecks.some((d: any) => d.id === 'deck-1')
    expect(resurrected).toBe(false)
  })

  test("La synchronisation n'ajoute pas un deck absent dans la liste", async () => {
    // Aucune liste persistée
    localStorageMock.setItem('flashcards-decks', JSON.stringify([]))
    // Deck courant neutre
    localStorageMock.setItem('flashcards-deck', JSON.stringify({ id: 'user-deck', name: 'Mon deck', description: '', cards: [] }))

    render(
      <FlashcardsProvider>
        <DeckInfo />
      </FlashcardsProvider>
    )

    // Déclencher une modification du deck pour activer la sync (en simulant un event)
    await act(async () => {
      window.dispatchEvent(new Event('flashcards-updated'))
    })

    const storedDecks = JSON.parse(localStorageMock.getItem('flashcards-decks') || '[]')
    expect(storedDecks.length).toBe(0)
  })
})
