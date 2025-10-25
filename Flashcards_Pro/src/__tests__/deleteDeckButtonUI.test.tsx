import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { FlashcardsProvider } from '../context/FlashcardsContext'
import Home from '../pages/Home'

// In-memory localStorage mock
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

function AppAt(pathname: string) {
  return (
    <MemoryRouter initialEntries={[pathname]}>
      <FlashcardsProvider>
        <Home />
      </FlashcardsProvider>
    </MemoryRouter>
  )
}

describe('UI - suppression via bouton direct', () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  test('Supprimer un set via le bouton direct et vérifier la non-réapparition', async () => {
    const seedDeck = { id: 'deck-2', name: 'Deck Bouton', description: '', cards: [] }
    window.localStorage.setItem('flashcards-decks', JSON.stringify([seedDeck]))

    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true as any)

    const { unmount } = render(AppAt('/accueil'))

    const deckTitle = await screen.findByText('Deck Bouton')
    expect(deckTitle).toBeInTheDocument()

    // Chercher le bouton "Supprimer le set" dans l'article correspondant
    const article = deckTitle.closest('article') as HTMLElement
    const deleteBtn = within(article).getByRole('button', { name: /supprimer le set/i })
    await userEvent.click(deleteBtn)

    // Disparu de la vue
    expect(screen.queryByText('Deck Bouton')).toBeNull()

    // Simuler un rafraîchissement
    unmount()
    render(AppAt('/accueil'))

    // Toujours absent
    expect(screen.queryByText('Deck Bouton')).toBeNull()

    // Vérifier stockage
    const storedDecks = JSON.parse(window.localStorage.getItem('flashcards-decks') || '[]')
    expect(storedDecks.some((d: any) => d.id === 'deck-2')).toBe(false)

    confirmSpy.mockRestore()
  })
})
