/**
 * CreateFlashcard - Component for creating new flashcards
 */

import React, { useState, useRef } from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'
import { Plus, Upload, X, Download } from 'lucide-react'
import type { Flashcard } from '../../types/flashcards'
import ImportFlashcards from './ImportFlashcards'
import DocumentFlashcardGenerator from './DocumentFlashcardGenerator'

interface CreateFlashcardProps {
  markAsModified?: () => void
}

export default function CreateFlashcard({ markAsModified }: CreateFlashcardProps) {
  const { addCard, addPendingCard } = useFlashcards()
  const [formData, setFormData] = useState({
    question: '',
    answer: '',
    questionImage: '',
    answerImage: '',
  })
  const [requiresValidation, setRequiresValidation] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const questionFileInputRef = useRef<HTMLInputElement>(null)
  const answerFileInputRef = useRef<HTMLInputElement>(null)

  const handleImageUpload = (type: 'question' | 'answer', file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      if (e.target?.result) {
        setFormData(prev => ({ 
          ...prev, 
          [`${type}Image`]: e.target?.result as string 
        }))
      }
    }
    reader.readAsDataURL(file)
  }

  const clearImage = (type: 'question' | 'answer') => {
    setFormData(prev => ({ 
      ...prev, 
      [`${type}Image`]: '' 
    }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    const newCard: Flashcard = {
      id: Date.now().toString(),
      question: formData.question,
      answer: formData.answer,
      questionImage: formData.questionImage || 'https://pub-cdn.sider.ai/u/U024HZYZWEG/web-coder/68ef20feb6c48f161d365913/resource/34e882bf-7e79-44f0-aa2f-62cd54c136a5.jpg',
      answerImage: formData.answerImage || 'https://pub-cdn.sider.ai/u/U024HZYZWEG/web-coder/68ef20feb6c48f161d365913/resource/535cea91-95b2-4ff8-b59b-27e8be811cfe.jpg',
    }

    if (requiresValidation) {
      addPendingCard(newCard)
    } else {
      addCard(newCard)
    }

    markAsModified?.()

    // Reset form
    setFormData({
      question: '',
      answer: '',
      questionImage: '',
      answerImage: '',
    })
    setRequiresValidation(false)

    // Show success message
    alert(requiresValidation 
      ? 'Flashcard créée avec succès et mise en attente de validation !' 
      : 'Flashcard créée avec succès !'
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-800">Créer des flashcards</h2>
        <div className="flex space-x-4">
          <button
            type="button"
            onClick={() => setShowImport(!showImport)}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-5 h-5 mr-2" />
            {showImport ? "Masquer l'import" : 'Importer en lot'}
          </button>
        </div>
      </div>

      {/* Document Generation Section */}
      <DocumentFlashcardGenerator markAsModified={markAsModified} />

      {/* Import Section */}
      {showImport && (
        <ImportFlashcards markAsModified={markAsModified} />
      )}

      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-6">Créer une flashcard individuelle</h3>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Question *
            </label>
            <textarea
              value={formData.question}
              onChange={(e) => setFormData(prev => ({ ...prev, question: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              rows={3}
              placeholder="Entrez la question..."
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Image de la question
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="url"
                value={formData.questionImage.startsWith('http') ? formData.questionImage : ''}
                onChange={(e) => setFormData(prev => ({ ...prev, questionImage: e.target.value }))}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="URL de l'image (optionnel)"
              />
              <input
                type="file"
                ref={questionFileInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    handleImageUpload('question', file)
                  }
                }}
                accept="image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => questionFileInputRef.current?.click()}
                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Upload className="w-4 h-4 mr-2" />
                Importer
              </button>
            </div>
            {formData.questionImage && (
              <div className="relative inline-block mt-2">
                <img
                  src={formData.questionImage}
                  alt="Question preview"
                  loading="lazy" className="w-32 h-32 object-cover rounded border"
                />
                <button
                  type="button"
                  onClick={() => clearImage('question')}
                  className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 hover:bg-red-700 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Réponse *
            </label>
            <textarea
              value={formData.answer}
              onChange={(e) => setFormData(prev => ({ ...prev, answer: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              rows={3}
              placeholder="Entrez la réponse..."
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Image de la réponse
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="url"
                value={formData.answerImage.startsWith('http') ? formData.answerImage : ''}
                onChange={(e) => setFormData(prev => ({ ...prev, answerImage: e.target.value }))}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="URL de l'image (optionnel)"
              />
              <input
                type="file"
                ref={answerFileInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    handleImageUpload('answer', file)
                  }
                }}
                accept="image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => answerFileInputRef.current?.click()}
                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Upload className="w-4 h-4 mr-2" />
                Importer
              </button>
            </div>
            {formData.answerImage && (
              <div className="relative inline-block mt-2">
                <img
                  src={formData.answerImage}
                  alt="Answer preview"
                  className="w-32 h-32 object-cover rounded border"
                />
                <button
                  type="button"
                  onClick={() => clearImage('answer')}
                  className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 hover:bg-red-700 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="requiresValidation"
              checked={requiresValidation}
              onChange={(e) => setRequiresValidation(e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="requiresValidation" className="text-sm text-gray-700">
              Nécessite une validation
            </label>
            <span className="text-xs text-gray-500">
              (La flashcard sera mise en attente de validation avant d'être ajoutée au deck)
            </span>
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              className="flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-5 h-5 mr-2" />
              Créer la flashcard
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}