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

function seedDeckAndPreviousProgress() {
  const deck = {
    id: 'deck-1',
    name: 'Deck test',
    description: 'Deck pour tests',
    cards: [
      { id: 'c1', question: 'Q1', answer: 'A1', questionImage: '', answerImage: '' },
      { id: 'c2', question: 'Q2', answer: 'A2', questionImage: '', answerImage: '' },
      { id: 'c3', question: 'Q3', answer: 'A3', questionImage: '', answerImage: '' },
      { id: 'c4', question: 'Q4', answer: 'A4', questionImage: '', answerImage: '' },
      { id: 'c5', question: 'Q5', answer: 'A5', questionImage: '', answerImage: '' },
    ],
  }
  // Liste des decks utilisée par l'accueil
  window.localStorage.setItem('flashcards-decks', JSON.stringify([deck]))
  // Deck courant utilisé par l'interface d'étude
  window.localStorage.setItem('flashcards-deck', JSON.stringify(deck))

  // Progression précédente sauvegardée
  const sessionProgress = {
    'deck-1': {
      currentIndex: 2,
      results: ['juste', 'faux', undefined, undefined, undefined],
      answered: 2,
      total: 5,
      percentage: 40,
      lastUpdated: Date.now() - 1000,
    },
  } as any
  window.localStorage.setItem('flashcards-session-progress', JSON.stringify(sessionProgress))

  const globalProgress = [{ deckId: 'deck-1', viewed: 2, total: 5 }]
  window.localStorage.setItem('flashcards-progress', JSON.stringify(globalProgress))
}

describe('Accueil - Sortie auto-sauvegardée met à jour le badge', () => {
  beforeEach(() => {
    localStorageMock.clear()
    seedDeckAndPreviousProgress()
  })

  test('Badge affiche la DERNIÈRE session après retour (auto-sauvegarde)', async () => {
    const user = userEvent.setup()
    render(<AppRouter />)

    // L'article du deck est présent et affiche 2/5 cartes
    const article = await screen.findByRole('article', { name: /deck test/i })
    expect(within(article).getByText(/2\/5 cartes/i)).toBeInTheDocument()

    // Démarrer le set
    const startBtn = within(article).getByRole('button', { name: /démarrer/i })
    await user.click(startBtn)

    // L'écran d'étude affiche la Q1 et on répond "Juste"
    await screen.findByText('Q1')
    await user.click(screen.getByRole('button', { name: /juste/i }))

  // Retour à l'accueil (auto-sauvegarde)
  await user.click(screen.getByRole('button', { name: /retour à l'accueil/i }))

  // De retour à l'accueil, le badge doit afficher la DERNIÈRE progression (1/5)
    const articleAfter = await screen.findByRole('article', { name: /deck test/i })
  expect(within(articleAfter).getByText(/1\/5 cartes/i)).toBeInTheDocument()

    // Contrôle de la valeur persistée
    const raw = window.localStorage.getItem('flashcards-progress')
    const arr = raw ? JSON.parse(raw) : []
    const entry = arr.find((x: any) => x.deckId === 'deck-1')
    expect(entry).toBeTruthy()
  expect(entry.viewed).toBe(1)
    expect(entry.total).toBe(5)
  })
})
