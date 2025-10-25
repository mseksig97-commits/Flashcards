/**
 * DeckEditModal - Modal component for editing deck name and description
 */

import React, { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import type { Deck, DeckFormData } from '../../types/flashcards'

/** Props for DeckEditModal component */
interface DeckEditModalProps {
  /** Deck to edit, null for creating new deck */
  deck: Deck | null
  /** Whether the modal is open */
  isOpen: boolean
  /** Handler when modal is closed */
  onClose: () => void
  /** Handler when deck is saved */
  onSave: (deckData: DeckFormData) => void
  /** Modal title */
  title: string
}

/**
 * DeckEditModal component - Provides modal interface for deck editing
 */
export default function DeckEditModal({ 
  deck, 
  isOpen, 
  onClose, 
  onSave, 
  title 
}: DeckEditModalProps) {
  const [formData, setFormData] = useState<DeckFormData>({
    name: '',
    description: ''
  })

  // Reset form when deck changes or modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: deck?.name || '',
        description: deck?.description || ''
      })
    }
  }, [deck, isOpen])

  /** Handle form input changes */
  const handleInputChange = (field: keyof DeckFormData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  /** Handle form submission */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.name.trim()) {
      onSave(formData)
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <h2 className="text-xl font-semibold text-slate-900">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Fermer"
            type="button"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Deck Name */}
          <div>
            <label htmlFor="deck-name" className="block text-sm font-medium text-slate-700 mb-2">
              Nom du set
            </label>
            <input
              id="deck-name"
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Entrez le nom du set"
              required
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label htmlFor="deck-description" className="block text-sm font-medium text-slate-700 mb-2">
              Description
            </label>
            <textarea
              id="deck-description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              placeholder="Indications, techniques, prise en charge…"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!formData.name.trim()}
            >
              {deck ? 'Modifier' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}