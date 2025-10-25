/**
 * FlashcardList - Component for managing existing flashcards.
 * - Cleaned up duplicates and unused imports.
 * - Memoized export to reduce re-renders.
 * - Images use loading="lazy" (no visual or behavioral change).
 */

import React, { useState, memo } from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'
import { Edit2, ArrowUp, ArrowDown, Trash2, CheckSquare, Square } from 'lucide-react'
import type { Flashcard } from '../../types/flashcards'
import EditFlashcardModal from './EditFlashcardModal'
import { toast } from 'sonner'

interface FlashcardListProps {
  markAsModified?: () => void
}

/**
 * FlashcardList - shows and manages the deck list.
 */
function FlashcardList({ markAsModified }: FlashcardListProps) {
  const { deck = { cards: [] }, updateCard, deleteCard, deleteMultipleCards, reorderCards } =
    useFlashcards()
  const [selectedCards, setSelectedCards] = useState<Set<string>>(new Set())
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [imagePreview, setImagePreview] = useState<{ src: string; alt: string } | null>(null)
  const [pendingEdits, setPendingEdits] = useState<Record<string, Partial<Flashcard>>>({})

  /** Toggle a card selection */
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
    if (selectedCards.size === deck.cards.length) {
      setSelectedCards(new Set())
    } else {
      setSelectedCards(new Set(deck.cards.map((card) => card.id)))
    }
  }

  /** Bulk delete */
  const handleDeleteSelected = () => {
    if (selectedCards.size === 0) return
    if (window.confirm(`Voulez-vous vraiment supprimer ${selectedCards.size} flashcard(s) ?`)) {
      deleteMultipleCards(Array.from(selectedCards))
      setSelectedCards(new Set())
      markAsModified?.()
    }
  }

  /** Move a card up/down */
  const handleMoveCard = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1
    if (newIndex >= 0 && newIndex < deck.cards.length) {
      reorderCards(index, newIndex)
      markAsModified?.()
    }
  }

  /** Open image preview */
  const handleImageClick = (src: string, alt: string) => {
    setImagePreview({ src, alt })
  }

  /** Save-all commit: merge current card edits into buffer, then persist all buffered edits and close */
  const handleSaveEdit = (updatedCard: Partial<Flashcard>) => {
    if (editingIndex == null || !editingCard) return
    // Add current card edits to buffer
    const buffer = { ...pendingEdits, [editingCard.id]: { ...pendingEdits[editingCard.id], ...updatedCard } }

    // Persist all buffered edits
    Object.entries(buffer).forEach(([id, updates]) => {
      if (updates && Object.keys(updates).length > 0) {
        updateCard(id, updates)
      }
    })
    markAsModified?.()

    // Clear state and close modal
    setPendingEdits({})
    setEditingCard(null)
    setEditingIndex(null)

    // Success toast
    toast.success('Modifications sauvegardées')
  }

  /** Open modal for a specific index */
  const openEditAtIndex = (index: number) => {
    const len = deck.cards.length
    if (len === 0) return
    const safeIndex = ((index % len) + len) % len
    setEditingIndex(safeIndex)
    setEditingCard(deck.cards[safeIndex])
  }

  /** Buffer previous/next: store current edits but do NOT persist, then navigate */
  const handlePrevFromModal = (updates: Partial<Flashcard>) => {
    if (editingIndex == null || !editingCard) return
    setPendingEdits((prev) => ({ ...prev, [editingCard.id]: { ...prev[editingCard.id], ...updates } }))
    openEditAtIndex(editingIndex - 1)
  }

  const handleNextFromModal = (updates: Partial<Flashcard>) => {
    if (editingIndex == null || !editingCard) return
    setPendingEdits((prev) => ({ ...prev, [editingCard.id]: { ...prev[editingCard.id], ...updates } }))
    openEditAtIndex(editingIndex + 1)
  }

  return (
    <div className="space-y-6">
      {/* Header with bulk actions */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-800">
          Liste des Flashcards ({deck.cards.length})
        </h2>
        {selectedCards.size > 0 && (
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-600">{selectedCards.size} sélectionné(s)</span>
            <button
              onClick={handleDeleteSelected}
              className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Supprimer la sélection
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={handleSelectAll}
                  className="flex items-center space-x-2 text-sm font-medium text-gray-700"
                >
                  {selectedCards.size === deck.cards.length ? (
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                  <span>#</span>
                </button>
              </th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Question</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Image Recto</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Réponse</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Image Verso</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {deck.cards.map((card, index) => (
              <tr key={card.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <button onClick={() => handleSelectCard(card.id)} className="flex items-center space-x-2">
                    {selectedCards.has(card.id) ? (
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Square className="w-4 h-4 text-gray-400" />
                    )}
                    <span className="text-sm text-gray-600">{index + 1}</span>
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="max-w-xs">
                    <p className="text-sm text-gray-900 line-clamp-2">{card.question}</p>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => handleImageClick(card.questionImage, 'Question')}
                    className="w-12 h-12 rounded border border-gray-300 overflow-hidden hover:opacity-80 transition-opacity"
                  >
                    <img
                      src={card.questionImage}
                      alt="Recto"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="max-w-xs">
                    <p className="text-sm text-gray-900 line-clamp-2">{card.answer}</p>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => handleImageClick(card.answerImage, 'Réponse')}
                    className="w-12 h-12 rounded border border-gray-300 overflow-hidden hover:opacity-80 transition-opacity"
                  >
                    <img
                      src={card.answerImage}
                      alt="Verso"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => openEditAtIndex(index)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                      title="Modifier"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleMoveCard(index, 'up')}
                      disabled={index === 0}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded transition-colors disabled:opacity-50"
                      title="Monter"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleMoveCard(index, 'down')}
                      disabled={index === deck.cards.length - 1}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded transition-colors disabled:opacity-50"
                      title="Descendre"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm('Voulez-vous vraiment supprimer cette flashcard ?')) {
                          deleteCard(card.id)
                          markAsModified?.()
                        }
                      }}
                      className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
          card={(() => {
            if (editingIndex != null && deck.cards[editingIndex]) {
              const base = deck.cards[editingIndex]
              const pending = pendingEdits[base.id] || {}
              return { ...base, ...pending } as Flashcard
            }
            return editingCard
          })()}
          onClose={() => {
            // Annuler: on abandonne toutes les modifications en mémoire
            setPendingEdits({})
            setEditingCard(null)
            setEditingIndex(null)
          }}
          onSave={handleSaveEdit}
          onPrev={handlePrevFromModal}
          onNext={handleNextFromModal}
          showNav
        />
      )}
    </div>
  )
}

export default memo(FlashcardList)