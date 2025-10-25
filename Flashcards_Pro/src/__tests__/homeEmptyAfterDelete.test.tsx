import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router'
import { FlashcardsProvider } from '../context/FlashcardsContext'
import Home from '../pages/Home'
import Settings from '../pages/Settings'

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

beforeAll(() => {
  // @ts-ignore
  window.alert = jest.fn()
})

function AppRouter() {
  return (
    <MemoryRouter initialEntries={["/"]}>
      <FlashcardsProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/accueil" element={<Home />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </FlashcardsProvider>
    </MemoryRouter>
  )
}

describe('Accueil - un set redevient vide après suppression de toutes ses cartes', () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  test('Après suppression de la seule carte: bouton Créer visible, crayon et Démarrer absents, compteur 0', async () => {
    const decks = [
      {
        id: 'deck-1',
        name: 'Set Test',
        description: '',
        cards: [ { id: 'c1', question: 'Q1', answer: 'A1', questionImage: '', answerImage: '' } ]
      },
    ]
    window.localStorage.setItem('flashcards-decks', JSON.stringify(decks))

    render(<AppRouter />)

    const deckArticle = await screen.findByRole('article', { name: /set test/i })
    // Démarrer et crayon présents initialement
    expect(within(deckArticle).getByRole('button', { name: /démarrer/i })).toBeInTheDocument()
    expect(within(deckArticle).getByRole('button', { name: /gérer les flashcards/i })).toBeInTheDocument()

    // Aller gérer
    await userEvent.click(within(deckArticle).getByRole('button', { name: /gérer les flashcards/i }))

    // On est sur l'onglet Gérer; supprimer la seule carte via bouton titre="Supprimer"
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true as any)
    const deleteButtons = await screen.findAllByTitle(/supprimer/i)
    await userEvent.click(deleteButtons[0])

    // Retour et sauvegarde
    await userEvent.click(screen.getByRole('button', { name: /retour/i }))
    const saveBtn = await screen.findByRole('button', { name: /sauvegarder les modifications/i })
    await userEvent.click(saveBtn)

    // De retour sur l'accueil: vérifier UI set vide
    const articleAfter = await screen.findByRole('article', { name: /set test/i })
    // Bouton Créer des flashcards visible
    expect(within(articleAfter).getByRole('button', { name: /créer des flashcards/i })).toBeInTheDocument()
    // Démarrer et crayon absents
    expect(within(articleAfter).queryByRole('button', { name: /démarrer/i })).toBeNull()
    expect(within(articleAfter).queryByRole('button', { name: /gérer les flashcards/i })).toBeNull()
    // Compteur 0 cartes
    expect(within(articleAfter).getByLabelText(/0 cartes/i)).toBeInTheDocument()

    confirmSpy.mockRestore()
  })
})
