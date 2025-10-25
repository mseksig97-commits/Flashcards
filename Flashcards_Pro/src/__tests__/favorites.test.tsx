import { describe, test, expect, beforeEach } from '@jest/globals';
import { act, render, fireEvent, screen } from '@testing-library/react';
import { FlashcardsProvider, useFlashcards } from '../context/FlashcardsContext';
import React from 'react';

// Mock du localStorage
const localStorageMock = (() => {
  let store: { [key: string]: string } = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    clear: () => {
      store = {};
    },
    removeItem: (key: string) => {
      delete store[key];
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Composant de test pour accéder au contexte
const TestComponent = () => {
  const { deck, favoriteCards, toggleFavorite } = useFlashcards();
  return (
    <div>
      <div data-testid="favorites-count">{favoriteCards.size}</div>
      <button 
        data-testid="toggle-favorite"
        onClick={() => toggleFavorite('test-card-1')}
      >
        Toggle Favorite
      </button>
    </div>
  );
};

describe('Gestion des favoris', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  test('Le deck favoris est unique et les favoris sont correctement gérés', () => {
    render(
      <FlashcardsProvider>
        <TestComponent />
      </FlashcardsProvider>
    );

    // Vérifier que le compteur de favoris commence à 0
    expect(screen.getByTestId('favorites-count').textContent).toBe('0');

    // Ajouter une carte aux favoris
    act(() => {
      fireEvent.click(screen.getByTestId('toggle-favorite'));
    });

    // Vérifier que le compteur est maintenant à 1
    expect(screen.getByTestId('favorites-count').textContent).toBe('1');

    // Vérifier que le localStorage ne contient pas de deck favoris dupliqué
    const storedDecks = JSON.parse(localStorageMock.getItem('flashcards-decks') || '[]');
    const favorisCount = storedDecks.filter((deck: any) => deck.id === 'favorites').length;
    expect(favorisCount).toBe(0);
  });
});