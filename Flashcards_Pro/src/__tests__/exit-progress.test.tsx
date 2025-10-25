import React from 'react'
import { describe, it, expect, beforeEach } from '@jest/globals'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import StudyScreen from '../components/StudyScreen'
import { FlashcardsProvider } from '../context/FlashcardsContext'

// Mock toast to avoid UI side effects
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    message: jest.fn(),
  },
}))

function seedDeckInStorage() {
  const deck = {
    id: 'deck-1',
    name: 'Test deck',
    description: 'Deck pour tests',
    cards: [
      { id: 'c1', question: 'Q1', answer: 'A1', questionImage: '', answerImage: '' },
      { id: 'c2', question: 'Q2', answer: 'A2', questionImage: '', answerImage: '' },
      { id: 'c3', question: 'Q3', answer: 'A3', questionImage: '', answerImage: '' },
      { id: 'c4', question: 'Q4', answer: 'A4', questionImage: '', answerImage: '' },
      { id: 'c5', question: 'Q5', answer: 'A5', questionImage: '', answerImage: '' },
    ],
  }
  localStorage.setItem('flashcards-deck', JSON.stringify(deck))
  // Assurer la présence dans la liste des decks pour éviter tout remplacement
  localStorage.setItem('flashcards-decks', JSON.stringify([deck]))
}

function seedPreviousProgressSnapshot() {
  // Shape compatible with useProgressStorage.getProgress (needs currentIndex + results)
  const progressMap = {
    'deck-1': {
      currentIndex: 2,
      results: ['juste', 'faux', undefined, undefined, undefined],
      // extra fields tolerated by other writers
      answered: 2,
      total: 5,
      percentage: 40,
      lastUpdated: Date.now() - 1000,
    },
  } as any
  localStorage.setItem('flashcards-session-progress', JSON.stringify(progressMap))
}

function getProgressFromStorage() {
  const raw = localStorage.getItem('flashcards-session-progress')
  return raw ? JSON.parse(raw) : null
}

function getSessionExitFromStorage() {
  const raw = localStorage.getItem('flashcards-session-exit')
  return raw ? JSON.parse(raw) : null
}

function renderStudy() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <FlashcardsProvider>
        <StudyScreen />
      </FlashcardsProvider>
    </MemoryRouter>
  )
}

describe('Sortie de session et progression (auto-sauvegarde)', () => {
  beforeEach(() => {
    localStorage.clear()
    seedDeckInStorage()
  })

  it('Retour à l\'accueil sauvegarde automatiquement une entrée de reprise de session', async () => {
    const user = userEvent.setup()
    renderStudy()

    // Attendre que la première carte soit affichée
    await screen.findByText('Q1')

    // Faire une réponse pour avoir des résultats non vides
    await user.click(screen.getByRole('button', { name: /juste/i }))

    // Cliquer directement sur "Retour à l'accueil" déclenche l'auto-sauvegarde
    await user.click(screen.getByRole('button', { name: /retour à l'accueil/i }))

    // Attendre que la sauvegarde explicite soit écrite
    await waitFor(() => {
      const exitMap = getSessionExitFromStorage()
      expect(exitMap).toBeTruthy()
      const entry = exitMap['deck-1']
      expect(entry).toBeTruthy()
      expect(entry.totalCards).toBe(5)
      expect(Array.isArray(entry.results)).toBe(true)
      expect(entry.results.some((r: any) => r === 'juste' || r === 'faux' || r === 'revoir')).toBe(true)
    })
  })
})
