/**
 * EditFlashcardModal - Shared modal to edit a flashcard content (question/answer + images).
 * - Controlled modal with local form state.
 * - Visual structure and labels preserved.
 */

import React, { useEffect, useState } from 'react'
import type { Flashcard } from '../../types/flashcards'
import { storeImage } from '../../utils/imageStorage'

/** Props for EditFlashcardModal */
export interface EditFlashcardModalProps {
  /** Card to edit */
  card: Flashcard
  /** Close callback */
  onClose: () => void
  /** Save callback with partial updates */
  onSave: (card: Partial<Flashcard>) => void
  /** Optional: navigate to previous card, providing current edits */
  onPrev?: (card: Partial<Flashcard>) => void
  /** Optional: navigate to next card, providing current edits */
  onNext?: (card: Partial<Flashcard>) => void
  /** Optional: show navigation arrows in header */
  showNav?: boolean
}

/**
 * EditFlashcardModal - Controlled modal with local form state.
 * Keeps the same visual structure and labels.
 */
export default function EditFlashcardModal({ card, onClose, onSave, onPrev, onNext, showNav }: EditFlashcardModalProps) {
  const [formData, setFormData] = useState({
    question: card.question,
    answer: card.answer,
    questionImage: card.questionImage,
    answerImage: card.answerImage,
  })

  // Sync local form when the selected card changes (navigation)
  useEffect(() => {
    setFormData({
      question: card.question,
      answer: card.answer,
      questionImage: card.questionImage,
      answerImage: card.answerImage,
    })
  }, [card.id])

  const handleFileToDataUrl = async (file: File): Promise<string> => {
    // Store image in IndexedDB and return ID
    const imageId = await storeImage(file)
    return imageId
  }

  /** Handle submit to propagate edits upward */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(formData)
    onClose()
  }

  // Support clavier: flèches gauche/droite pour naviguer
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      // Ne pas naviguer si l'utilisateur est en train d'éditer un champ
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || (target as any).isContentEditable)) {
        return
      }
      if (e.key === 'ArrowLeft' && onPrev) {
        e.preventDefault()
        onPrev(formData)
      } else if (e.key === 'ArrowRight' && onNext) {
        e.preventDefault()
        onNext(formData)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onPrev, onNext, formData])

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-semibold text-gray-800">Modifier la flashcard</h3>
            <div className="flex items-center gap-2">
              {showNav && (
                <>
                  <button
                    type="button"
                    aria-label="Précédent"
                    onClick={() => onPrev?.(formData)}
                    className="px-3 py-1.5 rounded hover:bg-gray-100 text-gray-700"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    aria-label="Suivant"
                    onClick={() => onNext?.(formData)}
                    className="px-3 py-1.5 rounded hover:bg-gray-100 text-gray-700"
                  >
                    →
                  </button>
                </>
              )}
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                ×
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Question</label>
              <textarea
                value={formData.question}
                onChange={(e) => setFormData((prev) => ({ ...prev, question: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                rows={3}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Image de la question</label>
              <div className="space-y-2">
                <input
                  type="url"
                  value={formData.questionImage}
                  onChange={(e) => setFormData((prev) => ({ ...prev, questionImage: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="URL de l'image"
                />
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600">ou importer un fichier</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        try {
                          const dataUrl = await handleFileToDataUrl(file)
                          setFormData((prev) => ({ ...prev, questionImage: dataUrl }))
                        } catch {}
                      }
                    }}
                    className="text-sm"
                  />
                </div>
                {formData.questionImage && (
                  <img
                    src={formData.questionImage}
                    alt="Question preview"
                    loading="lazy"
                    className="mt-2 w-32 h-32 object-cover rounded border"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Réponse</label>
              <textarea
                value={formData.answer}
                onChange={(e) => setFormData((prev) => ({ ...prev, answer: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                rows={3}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Image de la réponse</label>
              <div className="space-y-2">
                <input
                  type="url"
                  value={formData.answerImage}
                  onChange={(e) => setFormData((prev) => ({ ...prev, answerImage: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="URL de l'image"
                />
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600">ou importer un fichier</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        try {
                          const dataUrl = await handleFileToDataUrl(file)
                          setFormData((prev) => ({ ...prev, answerImage: dataUrl }))
                        } catch {}
                      }
                    }}
                    className="text-sm"
                  />
                </div>
                {formData.answerImage && (
                  <img
                    src={formData.answerImage}
                    alt="Answer preview"
                    loading="lazy"
                    className="mt-2 w-32 h-32 object-cover rounded border"
                  />
                )}
              </div>
            </div>

            <div className="flex justify-end space-x-4 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 bg-transparent border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Sauvegarder
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
