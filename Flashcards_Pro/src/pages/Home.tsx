/**
 * Home Page - Decides between the initial Landing screen and the main study UI.
 * - On first render, shows a Landing page listing decks.
 * - After selecting a deck, hides Landing and renders the existing study interface.
 */

import React, { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useFlashcards } from '../context/FlashcardsContext'
import StudyScreen from '../components/StudyScreen'
import ResultsView from '../components/ResultsView'
import Landing from '../components/home/Landing'
import { decks as availableDecks } from '../data/decks'

/**
 * Home component
 * - Controls initial deck selection without changing routes.
 * - Keeps the existing flashcards interface intact.
 */
export default function Home() {
  const { finished, replaceDeck } = useFlashcards()
  const [showLanding, setShowLanding] = useState(true)
  const location = useLocation()
  const navigate = useNavigate()

  /**
   * Handle route-based display logic
   */
  useEffect(() => {
    if (location.pathname === '/accueil') {
      setShowLanding(true)
    } else if (location.pathname === '/flashcards') {
      setShowLanding(false)
    }
  }, [location.pathname])

  /** Handle deck selection then switch to the flashcards interface */
  const handleSelect = (deck: (typeof availableDecks)[number]) => {
    replaceDeck(deck)
    navigate('/flashcards')
  }



  if (location.pathname === '/accueil' || showLanding) {
    return <Landing decks={availableDecks} onSelect={handleSelect} />
  }

  // Existing UI untouched
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      {finished ? <ResultsView onReturnToHome={() => navigate('/accueil')} /> : <StudyScreen />}
    </div>
  )
}