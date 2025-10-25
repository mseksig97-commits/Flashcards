import React from 'react'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { FlashcardsProvider } from '../context/FlashcardsContext'
import Home from '../pages/Home'

// Simple in-memory localStorage mock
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

// Helper wrapper
function AppAt(pathname: string) {
  return (
    <MemoryRouter initialEntries={[pathname]}>
      <FlashcardsProvider>
        <Home />
      </FlashcardsProvider>
    </MemoryRouter>
  )
}

describe('UI - suppression d\'un set depuis l\'accueil', () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  test('Supprimer un set et vérifier qu\'il ne réapparaît pas après rafraîchissement', async () => {
    // Préparer un deck utilisateur dans le storage
    const seedDeck = { id: 'deck-1', name: 'Deck Test', description: '', cards: [] }
    window.localStorage.setItem('flashcards-decks', JSON.stringify([seedDeck]))

    // Mock la confirmation
  const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true as any)

    // Render sur /accueil
    const { unmount } = render(AppAt('/accueil'))

    // Attendre que le deck apparaisse visuellement
    const deckTitle = await screen.findByText('Deck Test')
    expect(deckTitle).toBeInTheDocument()

    // Entrer en mode sélection
    const selectModeBtn = screen.getByRole('button', { name: 'Sélectionner' })
    await userEvent.click(selectModeBtn)

    // Cocher le deck "Deck Test"
    // On remonte à l'article contenant le titre, puis on clique la case de sélection dans cet article
    const article = deckTitle.closest('article') as HTMLElement
    const checkboxBtn = within(article).getByRole('button', { name: /sélectionner|désélectionner/i })
    await userEvent.click(checkboxBtn)

    // Cliquer le bouton Supprimer (1)
    const deleteBtn = screen.getByRole('button', { name: /supprimer \(1\)/i })
    await userEvent.click(deleteBtn)

    // La confirmation a été appelée
    expect(confirmSpy).toHaveBeenCalled()

    // Le deck ne doit plus être visible
    expect(screen.queryByText('Deck Test')).toBeNull()

    // Simuler un rafraîchissement: démonter puis remonter à nouveau
    unmount()
    render(AppAt('/accueil'))

    // Toujours absent après "rafraîchissement"
    expect(await screen.queryByText('Deck Test')).toBeNull()

    // Et il ne réapparaît pas dans le stockage
    const storedDecks = JSON.parse(window.localStorage.getItem('flashcards-decks') || '[]')
    expect(storedDecks.some((d: any) => d.id === 'deck-1')).toBe(false)

    confirmSpy.mockRestore()
  })
})
