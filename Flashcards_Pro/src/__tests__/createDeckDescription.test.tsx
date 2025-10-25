import { describe, test, expect } from '@jest/globals'
import React, { useEffect, useRef } from 'react'
import { render, waitFor } from '@testing-library/react'
import { useDecksManager } from '../hooks/useDecksManager'
import type { Deck } from '../types/flashcards'

// Mock localStorage simple
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = String(value)
    },
    removeItem: (key: string) => {
      delete store[key]
    },
    clear: () => {
      store = {}
    },
  }
})()

Object.defineProperty(window, 'localStorage', { value: localStorageMock })

function CreateDeckHarness({ name, description }: { name: string; description: string }) {
  const { createDeck } = useDecksManager([])
  const didRun = useRef(false)

  useEffect(() => {
    if (didRun.current) return
    didRun.current = true
    ;(async () => {
      await createDeck({ name, description })
    })()
  }, [createDeck, name, description])

  return null
}

describe('Création de deck - description persistée', () => {
  test('la description saisie est stockée telle quelle', async () => {
    window.localStorage.clear()
    const name = 'Set Test';
    const description = 'Ma description personnalisée';

    render(<CreateDeckHarness name={name} description={description} />)
    // Attendre que la sauvegarde dans le localStorage soit effectuée
    await waitFor(() => {
      const raw = window.localStorage.getItem('flashcards-decks')
      expect(raw).not.toBeNull()
    })

    const raw = window.localStorage.getItem('flashcards-decks')
    expect(raw).not.toBeNull()
    const saved: Deck[] = JSON.parse(raw as string)
    expect(saved.length).toBe(1)
    expect(saved[0].name).toBe(name)
    expect(saved[0].description).toBe(description)
  })
})
