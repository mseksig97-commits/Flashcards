import React from 'react'
import { render, screen, within } from '@testing-library/react'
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

function seedDeckWithPriorHundredPercent() {
  const deck = {
    id: 'deck-100',
    name: 'Deck 100%',
    description: 'Deck complété',
    cards: [
      { id: 'c1', question: 'Q1', answer: 'A1', questionImage: '', answerImage: '' },
      { id: 'c2', question: 'Q2', answer: 'A2', questionImage: '', answerImage: '' },
      { id: 'c3', question: 'Q3', answer: 'A3', questionImage: '', answerImage: '' },
      { id: 'c4', question: 'Q4', answer: 'A4', questionImage: '', answerImage: '' },
      { id: 'c5', question: 'Q5', answer: 'A5', questionImage: '', answerImage: '' },
    ],
  }

  // Liste des decks et deck courant
  window.localStorage.setItem('flashcards-decks', JSON.stringify([deck]))
  window.localStorage.setItem('flashcards-deck', JSON.stringify(deck))

  // Progression globale précédente à 100%
  const globalProgress = [{ deckId: 'deck-100', viewed: 5, total: 5 }]
  window.localStorage.setItem('flashcards-progress', JSON.stringify(globalProgress))

  // Aucun session-progress actif
  window.localStorage.setItem('flashcards-session-progress', JSON.stringify({}))
}

describe('Accueil - Dernière session sauvegardée remplace un ancien 100%', () => {
  beforeEach(() => {
    localStorageMock.clear()
    seedDeckWithPriorHundredPercent()
  })

  test('Après une session partielle sauvegardée, le badge affiche la dernière progression (ex: 1/5)', async () => {
    const user = userEvent.setup()
    render(<AppRouter />)

    // Au départ, l'article affiche 5/5 cartes (100%)
    const article = await screen.findByRole('article', { name: /deck 100%/i })
    expect(within(article).getByText(/5\/5 cartes/i)).toBeInTheDocument()

    // Démarrer le set
    const startBtn = within(article).getByRole('button', { name: /démarrer/i })
    await user.click(startBtn)

    // Répondre à une première carte
    await screen.findByText('Q1')
    await user.click(screen.getByRole('button', { name: /juste/i }))

  // Retour à l'accueil (auto-sauvegarde)
  await user.click(screen.getByRole('button', { name: /retour à l'accueil/i }))

    // De retour à l'accueil, le badge doit afficher la progression de la DERNIÈRE session (1/5)
    const articleAfter = await screen.findByRole('article', { name: /deck 100%/i })
    expect(within(articleAfter).getByText(/1\/5 cartes/i)).toBeInTheDocument()

    // Contrôle persisté
    const raw = window.localStorage.getItem('flashcards-progress')
    const arr = raw ? JSON.parse(raw) : []
    const entry = arr.find((x: any) => x.deckId === 'deck-100')
    expect(entry).toBeTruthy()
    expect(entry.viewed).toBe(1)
    expect(entry.total).toBe(5)
  })
})
