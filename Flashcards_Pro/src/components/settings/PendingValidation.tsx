/**
 * PendingValidation - Component for managing pending flashcards awaiting validation.
 * - Cleaned up duplicates and unused imports.
 * - Memoized export to reduce re-renders.
 * - Images use loading="lazy" (no visual or behavioral change).
 */

import React, { useEffect, useMemo, useState, memo } from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'
import { CheckSquare, Square, CheckCircle, XCircle, Edit2, Trash2 } from 'lucide-react'
import type { Flashcard } from '../../types/flashcards'
import EditFlashcardModal from './EditFlashcardModal'

interface PendingValidationProps {
  markAsModified?: () => void
}

/**
 * PendingValidation - List and bulk actions for pending cards.
 */
function PendingValidation({ markAsModified }: PendingValidationProps) {
  const { pendingCards = [], validatePendingCard, rejectPendingCard, updatePendingCard } = useFlashcards()
  const [selectedCards, setSelectedCards] = useState<Set<string>>(new Set())
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null)
  const [imagePreview, setImagePreview] = useState<{ src: string; alt: string } | null>(null)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  const sortedCards = useMemo(() => pendingCards, [pendingCards])

  const openViewerAt = (id: string) => {
    const idx = sortedCards.findIndex(c => c.id === id)
    if (idx >= 0) setViewerIndex(idx)
  }

  const closeViewer = () => setViewerIndex(null)

  const goPrev = () => {
    if (viewerIndex === null || sortedCards.length === 0) return
    setViewerIndex((prev) => (prev! > 0 ? (prev! - 1) : (sortedCards.length - 1)))
  }

  const goNext = () => {
    if (viewerIndex === null || sortedCards.length === 0) return
    setViewerIndex((prev) => ((prev! + 1) % sortedCards.length))
  }

  useEffect(() => {
    if (viewerIndex === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goPrev()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        closeViewer()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewerIndex])

  /** Toggle selection */
  const handleSelectCard = (id: string) => {
    const newSelected = new Set(selectedCards)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedCards(newSelected)
  }

  /** Toggle select all */
  const handleSelectAll = () => {
    if (selectedCards.size === pendingCards.length) {
      setSelectedCards(new Set())
    } else {
      setSelectedCards(new Set(pendingCards.map((card) => card.id)))
    }
  }

  /** Bulk validate */
  const handleValidateSelected = () => {
    if (selectedCards.size === 0) return

    if (window.confirm(`Voulez-vous vraiment valider ${selectedCards.size} flashcard(s) ?`)) {
      selectedCards.forEach((id) => {
        validatePendingCard(id)
      })
      setSelectedCards(new Set())
      markAsModified?.()
    }
  }

  /** Bulk reject */
  const handleRejectSelected = () => {
    if (selectedCards.size === 0) return

    if (window.confirm(`Voulez-vous vraiment supprimer ${selectedCards.size} flashcard(s) ?`)) {
      selectedCards.forEach((id) => {
        rejectPendingCard(id)
      })
      setSelectedCards(new Set())
      markAsModified?.()
    }
  }

  /** Open image preview */
  const handleImageClick = (src: string, alt: string) => {
    setImagePreview({ src, alt })
  }

  /** Save edit from modal */
  const handleSaveEdit = (updatedCard: Partial<Flashcard>) => {
    if (editingCard) {
      updatePendingCard(editingCard.id, updatedCard)
      markAsModified?.()
    }
  }

  return (
    <div className="space-y-6">
      {/* Header with bulk actions */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-800">
          Cartes en attente de validation ({pendingCards.length})
        </h2>
        {selectedCards.size > 0 && (
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-600">{selectedCards.size} sélectionné(s)</span>
            <button
              onClick={handleValidateSelected}
              className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Valider la sélection
            </button>
            <button
              onClick={handleRejectSelected}
              className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Supprimer la sélection
            </button>
          </div>
        )}
      </div>

      {/* Selection controls */}
      <div className="flex items-center space-x-4">
        <button onClick={handleSelectAll} className="flex items-center space-x-2 text-sm font-medium text-gray-700">
          {selectedCards.size === pendingCards.length ? (
            <CheckSquare className="w-4 h-4 text-blue-600" />
          ) : (
            <Square className="w-4 h-4 text-gray-400" />
          )}
          <span>Tout sélectionner</span>
        </button>
        {selectedCards.size > 0 && (
          <button onClick={() => setSelectedCards(new Set())} className="text-sm text-gray-600 hover:text-gray-800">
            Tout désélectionner
          </button>
        )}
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {pendingCards.map((card) => (
          <div
            key={card.id}
            className={`bg-white border rounded-lg p-4 transition-colors ${
              selectedCards.has(card.id) ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
            }`}
            onClick={(e) => {
              // Éviter d'ouvrir le viewer si on clique sur une action
              const target = e.target as HTMLElement
              if (target.closest('button, input, textarea, a, svg')) return
              openViewerAt(card.id)
            }}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-2">
                <button onClick={() => handleSelectCard(card.id)} className="flex items-center">
                  {selectedCards.has(card.id) ? (
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                </button>
              </div>
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => setEditingCard(card)}
                  className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  title="Modifier"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => validatePendingCard(card.id)}
                  className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors"
                  title="Valider"
                >
                  <CheckCircle className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Voulez-vous vraiment supprimer cette flashcard ?')) {
                      rejectPendingCard(card.id)
                      markAsModified?.()
                    }
                  }}
                  className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                  title="Supprimer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Card content */}
            <div className="space-y-3">
              <div>
                <h4 className="font-medium text-gray-700 text-sm mb-1">Question</h4>
                <p className="text-gray-900 text-sm">{card.question}</p>
              </div>

              {card.questionImage && (
                <div>
                  <h4 className="font-medium text-gray-700 text-sm mb-1">Image de la question</h4>
                  <button
                    onClick={() => handleImageClick(card.questionImage, 'Question')}
                    className="w-full h-20 rounded border border-gray-300 overflow-hidden hover:opacity-80 transition-opacity"
                  >
                    <img
                      src={card.questionImage}
                      alt="Question"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                </div>
              )}

              <div>
                <h4 className="font-medium text-gray-700 text-sm mb-1">Réponse</h4>
                <p className="text-gray-900 text-sm">{card.answer}</p>
              </div>

              {card.answerImage && (
                <div>
                  <h4 className="font-medium text-gray-700 text-sm mb-1">Image de la réponse</h4>
                  <button
                    onClick={() => handleImageClick(card.answerImage, 'Réponse')}
                    className="w-full h-20 rounded border border-gray-300 overflow-hidden hover:opacity-80 transition-opacity"
                  >
                    <img
                      src={card.answerImage}
                      alt="Réponse"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {pendingCards.length === 0 && (
        <div className="text-center py-12">
          <div className="text-gray-400 mb-4">
            <CheckCircle className="w-16 h-16 mx-auto" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Aucune carte en attente</h3>
          <p className="text-gray-600">Toutes les cartes ont été validées.</p>
        </div>
      )}

      {/* Image Preview Modal */}
      {imagePreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-lg max-w-4xl w-full">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-800">Aperçu de l'image</h3>
                <button
                  onClick={() => setImagePreview(null)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  ×
                </button>
              </div>
              <img
                src={imagePreview.src}
                alt={imagePreview.alt}
                className="w-full h-96 object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingCard && (
        <EditFlashcardModal
          card={editingCard}
          onClose={() => setEditingCard(null)}
          onSave={handleSaveEdit}
        />
      )}

      {/* Viewer Modal */}
      {viewerIndex !== null && sortedCards[viewerIndex] && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full relative">
            <button
              aria-label="Fermer"
              className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
              onClick={closeViewer}
            >
              ×
            </button>
            <div className="flex items-center justify-between px-3 sm:px-6 py-3 border-b">
              <button
                onClick={goPrev}
                className="px-3 py-2 rounded hover:bg-gray-100"
                aria-label="Précédent"
              >
                ←
              </button>
              <div className="text-sm text-gray-600">
                {viewerIndex + 1} / {sortedCards.length}
              </div>
              <button
                onClick={goNext}
                className="px-3 py-2 rounded hover:bg-gray-100"
                aria-label="Suivant"
              >
                →
              </button>
            </div>
            <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[75vh] overflow-auto">
              <div>
                <h4 className="font-semibold text-gray-800 mb-2">Recto (Question)</h4>
                {sortedCards[viewerIndex].questionImage && (
                  <img src={sortedCards[viewerIndex].questionImage} alt="Recto" className="w-full h-64 object-contain rounded border" />
                )}
                <p className="mt-2 text-gray-900 whitespace-pre-wrap">{sortedCards[viewerIndex].question}</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-800 mb-2">Verso (Réponse)</h4>
                {sortedCards[viewerIndex].answerImage && (
                  <img src={sortedCards[viewerIndex].answerImage} alt="Verso" className="w-full h-64 object-contain rounded border" />
                )}
                <p className="mt-2 text-gray-900 whitespace-pre-wrap">{sortedCards[viewerIndex].answer}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default memo(PendingValidation)