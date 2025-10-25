/**
 * Settings Page - Flashcard management interface with unsaved changes confirmation
 */

import React, { useState, useCallback, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { useFlashcards } from '../context/FlashcardsContext'
import FlashcardList from '../components/settings/FlashcardList'
import CreateFlashcard from '../components/settings/CreateFlashcard'
import PendingValidation from '../components/settings/PendingValidation'
import ImageStorageInfo from '../components/settings/ImageStorageInfo'
import StorageCleanup from '../components/settings/StorageCleanup'
import { ArrowLeft, Settings as SettingsIcon } from 'lucide-react'

export default function Settings() {
  const navigate = useNavigate()
  const location = useLocation()
  const { deck, pendingCards = [], replaceDeck, replacePendingCards } = useFlashcards()
  const [activeTab, setActiveTab] = useState<'manage' | 'create' | 'pending'>('manage')
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [initialDeckState, setInitialDeckState] = useState(JSON.stringify(deck))
  const [initialPendingState, setInitialPendingState] = useState(JSON.stringify(pendingCards))

  const hasPendingCards = pendingCards && pendingCards.length > 0

  // Check for changes when deck or pending cards change
  useEffect(() => {
    const currentDeckState = JSON.stringify(deck)
    const currentPendingState = JSON.stringify(pendingCards)
    
    const hasDeckChanged = currentDeckState !== initialDeckState
    const hasPendingChanged = currentPendingState !== initialPendingState
    
    setHasUnsavedChanges(hasDeckChanged || hasPendingChanged)
  }, [deck, pendingCards, initialDeckState, initialPendingState])

  // Reset initial state only when component mounts, not when switching tabs
  useEffect(() => {
    setInitialDeckState(JSON.stringify(deck))
    setInitialPendingState(JSON.stringify(pendingCards))
  }, [])

  // Initialiser l'onglet actif depuis le hash de l'URL (#manage, #create, #pending)
  useEffect(() => {
    const hash = (location.hash || '').replace('#', '')
    if (hash === 'manage' || hash === 'create' || hash === 'pending') {
      setActiveTab(hash as 'manage' | 'create' | 'pending')
    }
  }, [location.hash])

  const handleBackClick = () => {
    if (hasUnsavedChanges) {
      setShowConfirmation(true)
    } else {
      // Retour à la page d'accueil
      navigate('/accueil')
    }
  }

  const handleConfirmNavigation = (shouldNavigate: boolean) => {
    setShowConfirmation(false)
    if (shouldNavigate) {
      navigate('/')
    }
  }

  const markAsModified = useCallback(() => {
    setHasUnsavedChanges(true)
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-4">
            <button
              onClick={handleBackClick}
              className="flex items-center px-4 py-2 bg-transparent border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </button>
            <div className="flex items-center space-x-3">
              <SettingsIcon className="w-8 h-8 text-blue-600" />
              <h1 className="text-3xl font-bold text-gray-800">Paramètres</h1>
              {hasUnsavedChanges && (
                <span className="text-sm text-orange-600 bg-orange-100 px-2 py-1 rounded-full">
                  Modifications non sauvegardées
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-md mb-6">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('manage')}
              className={`flex-1 py-4 px-6 text-center font-medium transition-colors ${
                activeTab === 'manage'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Gérer les Flashcards
            </button>
            <button
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-4 px-6 text-center font-medium transition-colors ${
                activeTab === 'create'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Créer des Flashcards
            </button>
            {hasPendingCards && (
              <button
                onClick={() => setActiveTab('pending')}
                className={`flex-1 py-4 px-6 text-center font-medium transition-colors relative ${
                  activeTab === 'pending'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                En attente de validation
                <span className="absolute top-2 right-6 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {pendingCards.length}
                </span>
              </button>
            )}
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {activeTab === 'manage' && <FlashcardList markAsModified={markAsModified} />}
            {activeTab === 'create' && <CreateFlashcard markAsModified={markAsModified} />}
            {activeTab === 'pending' && <PendingValidation markAsModified={markAsModified} />}
            
            {/* Storage info - shown on all tabs */}
            <div className="mt-6">
              <ImageStorageInfo />
            </div>

            {/* Danger zone: nettoyage et réinitialisation complète */}
            <div className="mt-6">
              <StorageCleanup onCleanupComplete={() => { /* no-op */ }} />
            </div>
          </div>
        </div>

        {/* Confirmation Dialog */}
        {showConfirmation && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-lg max-w-md w-full">
              <div className="p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">
                  Modifications non sauvegardées
                </h3>
                <p className="text-gray-600 mb-6">
                  Vous avez des modifications non sauvegardées. Que souhaitez-vous faire ?
                </p>
                <div className="flex justify-end space-x-4">
                  <button
                    onClick={() => handleConfirmNavigation(false)}
                    className="px-4 py-2 bg-transparent border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={() => {
                      // Restaurer l'état initial du deck et des cartes en attente
                      replaceDeck(JSON.parse(initialDeckState))
                      replacePendingCards(JSON.parse(initialPendingState))
                      setShowConfirmation(false)
                      navigate('/accueil')
                    }}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Quitter sans sauvegarder
                  </button>
                  <button
                    onClick={() => {
                      // Mettre à jour l'état initial pour refléter les changements actuels
                      setInitialDeckState(JSON.stringify(deck))
                      setInitialPendingState(JSON.stringify(pendingCards))
                      setShowConfirmation(false)
                      navigate('/accueil')
                    }}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    Sauvegarder les modifications
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}