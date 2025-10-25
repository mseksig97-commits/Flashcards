import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router'
import { FlashcardsProvider } from '../context/FlashcardsContext'
import Home from '../pages/Home'
import Settings from '../pages/Settings'

// Lightweight localStorage mock per test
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
    <MemoryRouter initialEntries={["/"]}>
      <FlashcardsProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </FlashcardsProvider>
    </MemoryRouter>
  )
}

describe('Accueil - affichage selon set vide ou non', () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  test('Set vide: affiche "Créer des flashcards" (pas de crayon ni "Démarrer"); Set non-vide: affiche "Démarrer" + crayon', async () => {
    const decks = [
      { id: 'empty-deck', name: 'Set Vide', description: '', cards: [] },
      { id: 'non-empty', name: 'Set Non Vide', description: '', cards: [ { id: 'c1', question: 'Q1', answer: 'A1' } ] },
    ]
    window.localStorage.setItem('flashcards-decks', JSON.stringify(decks))

    render(<AppRouter />)

    // Vérifier la carte du set vide
    const emptyDeckArticle = await screen.findByRole('article', { name: /set vide/i })
    // Dans cet article, "Créer des flashcards" doit exister
    expect(within(emptyDeckArticle).getByRole('button', { name: /créer des flashcards/i })).toBeInTheDocument()
    // "Démarrer" ne doit pas exister
    expect(within(emptyDeckArticle).queryByRole('button', { name: /démarrer/i })).toBeNull()
    // Crayon (gérer) ne doit pas exister
    expect(within(emptyDeckArticle).queryByRole('button', { name: /gérer les flashcards/i })).toBeNull()

    // Vérifier la carte du set non vide
    const nonEmptyDeckArticle = await screen.findByRole('article', { name: /set non vide/i })
    // "Démarrer" doit exister
    expect(within(nonEmptyDeckArticle).getByRole('button', { name: /démarrer/i })).toBeInTheDocument()
    // Crayon doit exister
    expect(within(nonEmptyDeckArticle).getByRole('button', { name: /gérer les flashcards/i })).toBeInTheDocument()
    // "Créer des flashcards" ne doit pas exister
    expect(within(nonEmptyDeckArticle).queryByRole('button', { name: /créer des flashcards/i })).toBeNull()

    // Cliquer sur "Créer des flashcards" du set vide doit naviguer vers Settings onglet "Créer"
    await userEvent.click(within(emptyDeckArticle).getByRole('button', { name: /créer des flashcards/i }))

    // Vérifier que l'onglet Créer est actif via le titre du module CreateFlashcard
    expect(await screen.findByRole('heading', { name: /créer des flashcards/i })).toBeInTheDocument()
  })
})
