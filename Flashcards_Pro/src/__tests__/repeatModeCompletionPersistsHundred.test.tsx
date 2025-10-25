import React from 'react'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router'
import { FlashcardsProvider } from '../context/FlashcardsContext'
import Home from '../pages/Home'
import Settings from '../pages/Settings'

// Mock toast to avoid UI side effects
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    message: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}))

// In-memory localStorage mock
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = String(value) },
    removeItem: (key: string) => { delete store[key] },
    clear: () => { store = {} },
  }
})()
Object.defineProperty(window, 'localStorage', { value: localStorageMock })

function AppRouter() {
  return (
    <MemoryRouter initialEntries={["/accueil"]}>
      <FlashcardsProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/accueil" element={<Home />} />
          <Route path="/flashcards" element={<Home />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </FlashcardsProvider>
    </MemoryRouter>
  )
}

function seedDeck() {
  const deck = {
    id: 'deck-repeat',
    name: 'Deck Répétition',
    description: 'Deck pour tests en mode répétition',
    cards: [
      { id: 'c1', question: 'Q1', answer: 'A1', questionImage: '', answerImage: '' },
      { id: 'c2', question: 'Q2', answer: 'A2', questionImage: '', answerImage: '' },
      { id: 'c3', question: 'Q3', answer: 'A3', questionImage: '', answerImage: '' },
    ],
  }

  window.localStorage.setItem('flashcards-decks', JSON.stringify([deck]))
  window.localStorage.setItem('flashcards-deck', JSON.stringify(deck))

  // Clean session-progress and progress
  window.localStorage.setItem('flashcards-session-progress', JSON.stringify({}))
  window.localStorage.setItem('flashcards-progress', JSON.stringify([]))
}

describe('Mode Répétition - Complétion totale persiste 100% et nettoie la session', () => {
  beforeEach(() => {
    localStorageMock.clear()
    seedDeck()
  })

  it('Maîtriser toutes les cartes déclenche 100% persistant et supprime la session-progress', async () => {
    const user = userEvent.setup()
    render(<AppRouter />)

    // Démarrer le set
    const article = await screen.findByRole('article', { name: /deck répétition/i })
    const startBtn = within(article).getByRole('button', { name: /démarrer/i })
    await user.click(startBtn)

    // Passer en mode Répétition
    const repeatBtn = await screen.findByRole('button', { name: /répétition/i })
    await user.click(repeatBtn)

    // Répondre "Juste" à toutes les cartes pour les maîtriser
    for (let i = 0; i < 3; i++) {
      await screen.findByText(new RegExp(`Q${i + 1}`))
      await user.click(screen.getByRole('button', { name: /juste/i }))
    }

    // Attendre l'affichage des résultats
    await screen.findByRole('heading', { name: /résultats/i })

    // Vérifier que la session a été nettoyée et que le fallback 100% est écrit
    await waitFor(() => {
      const sessionRaw = window.localStorage.getItem('flashcards-session-progress')
      const sessionMap = sessionRaw ? JSON.parse(sessionRaw) : {}
      expect(sessionMap['deck-repeat']).toBeUndefined()

      const progressRaw = window.localStorage.getItem('flashcards-progress')
      const progressArr = progressRaw ? JSON.parse(progressRaw) : []
      const entry = progressArr.find((x: any) => x.deckId === 'deck-repeat')
      expect(entry).toBeTruthy()
      expect(entry.viewed).toBe(3)
      expect(entry.total).toBe(3)
    })

    // Retour à l'accueil et vérifier le badge 3/3
    const backBtn = screen.getByRole('button', { name: /retour à l'accueil/i })
    await user.click(backBtn)

    const articleAfter = await screen.findByRole('article', { name: /deck répétition/i })
    expect(within(articleAfter).getByText(/3\/3 cartes/i)).toBeInTheDocument()
  })
})
