import React from 'react'
import { render, screen } from '@testing-library/react'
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

describe('UI - suppression multiple', () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  test('Tout sélectionner puis Supprimer (n) → aucun deck ne réapparaît', async () => {
    const seed = [
      { id: 'deck-a', name: 'Set A', description: '', cards: [] },
      { id: 'deck-b', name: 'Set B', description: '', cards: [] },
    ]
    window.localStorage.setItem('flashcards-decks', JSON.stringify(seed))

    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true as any)

    const { unmount } = render(AppAt('/accueil'))

    // S'assurer que les decks sont visibles
    expect(await screen.findByText('Set A')).toBeInTheDocument()
    expect(await screen.findByText('Set B')).toBeInTheDocument()

    // Mode sélection
    await userEvent.click(screen.getByRole('button', { name: 'Sélectionner' }))

    // Tout sélectionner
    await userEvent.click(screen.getByRole('button', { name: 'Tout sélectionner' }))

    // Supprimer (n)
    const deleteBtn = await screen.findByRole('button', { name: /supprimer \(\d+\)/i })
    await userEvent.click(deleteBtn)

    // Ni A ni B ne doivent rester
    expect(screen.queryByText('Set A')).toBeNull()
    expect(screen.queryByText('Set B')).toBeNull()

    // Simuler un "rafraîchissement"
    unmount()
    render(AppAt('/accueil'))

    expect(screen.queryByText('Set A')).toBeNull()
    expect(screen.queryByText('Set B')).toBeNull()

    const storedDecks = JSON.parse(window.localStorage.getItem('flashcards-decks') || '[]')
    expect(storedDecks.some((d: any) => d.id === 'deck-a')).toBe(false)
    expect(storedDecks.some((d: any) => d.id === 'deck-b')).toBe(false)

    confirmSpy.mockRestore()
  })
})
