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

// Mock alert to avoid noisy dialogs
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

describe('Flux: création d\'une flashcard met à jour l\'accueil', () => {
  beforeEach(() => {
    localStorageMock.clear()
  })

  test('Set vide → créer une carte → accueil affiche Démarrer + crayon et compteur = 1', async () => {
    const decks = [
      { id: 'empty-deck', name: 'Set Vide', description: '', cards: [] },
    ]
    window.localStorage.setItem('flashcards-decks', JSON.stringify(decks))

    render(<AppRouter />)

    const emptyDeckArticle = await screen.findByRole('article', { name: /set vide/i })

    // Bouton Créer des flashcards présent
    const createBtn = within(emptyDeckArticle).getByRole('button', { name: /créer des flashcards/i })
    expect(createBtn).toBeInTheDocument()

    // Cliquer pour aller sur Settings#create
    await userEvent.click(createBtn)

    // Onglet Créer affiché
    expect(await screen.findByRole('heading', { name: /créer des flashcards/i })).toBeInTheDocument()

    // Remplir le formulaire minimal et soumettre
  const question = await screen.findByPlaceholderText(/entrez la question/i)
  await userEvent.type(question, 'Q1')
  const answer = await screen.findByPlaceholderText(/entrez la réponse/i)
  await userEvent.type(answer, 'A1')
    await userEvent.click(screen.getByRole('button', { name: /créer la flashcard/i }))

    // Revenir à l\'accueil via Retour puis \"Sauvegarder les modifications\"
    await userEvent.click(screen.getByRole('button', { name: /retour/i }))
    const saveBtn = await screen.findByRole('button', { name: /sauvegarder les modifications/i })
    await userEvent.click(saveBtn)

    // Vérifier que la carte du set affiche maintenant Démarrer + crayon et plus \"Créer des flashcards\"
    const articleAfter = await screen.findByRole('article', { name: /set vide/i })
    // Démarrer présent
    expect(within(articleAfter).getByRole('button', { name: /démarrer/i })).toBeInTheDocument()
    // Crayon présent
    expect(within(articleAfter).getByRole('button', { name: /gérer les flashcards/i })).toBeInTheDocument()
    // Créer des flashcards absent
    expect(within(articleAfter).queryByRole('button', { name: /créer des flashcards/i })).toBeNull()

    // Compteur = 1 cartes
    expect(within(articleAfter).getByLabelText(/1 cartes/i)).toBeInTheDocument()
  })
})
