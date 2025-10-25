/**
 * ImportFlashcards - Component for importing flashcards from Excel/CSV files or text input
 */

import React, { useState, useRef } from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'
import { Upload, FileText, Clipboard, X } from 'lucide-react'
import type { Flashcard } from '../../types/flashcards'

interface ImportFlashcardsProps {
  markAsModified?: () => void
}

export default function ImportFlashcards({ markAsModified }: ImportFlashcardsProps) {
  const { addCard, addPendingCard } = useFlashcards()
  const [importMethod, setImportMethod] = useState<'file' | 'text'>('file')
  const [textInput, setTextInput] = useState('')
  const [requiresValidation, setRequiresValidation] = useState(false)
  const [previewCards, setPreviewCards] = useState<Flashcard[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const parseCSV = (content: string): Array<{question: string, answer: string}> => {
    const lines = content.split('\n').filter(line => line.trim())
    const cards: Array<{question: string, answer: string}> = []
    
    for (const line of lines) {
      // Support multiple separators: comma, semicolon, tab
      const separators = [',', ';', '\t']
      let separator = ','
      
      // Find the most common separator in the line
      const separatorCounts = separators.map(sep => ({
        sep,
        count: (line.match(new RegExp(sep, 'g')) || []).length
      }))
      
      const mostCommon = separatorCounts.reduce((prev, current) => 
        current.count > prev.count ? current : prev
      )
      
      if (mostCommon.count > 0) {
        separator = mostCommon.sep
      }
      
      // Enhanced parsing with proper handling of quotes and special characters
      let parts: string[] = []
      let currentPart = ''
      let inQuotes = false
      let quoteChar = ''
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i]
        
        if ((char === '"' || char === "'") && !inQuotes) {
          inQuotes = true
          quoteChar = char
        } else if (char === quoteChar && inQuotes) {
          inQuotes = false
        } else if (char === separator && !inQuotes) {
          parts.push(currentPart)
          currentPart = ''
        } else {
          currentPart += char
        }
      }
      
      // Add the last part
      if (currentPart || line[line.length - 1] === separator) {
        parts.push(currentPart)
      }
      
      // Clean up parts - remove surrounding quotes and trim
      parts = parts.map(part => {
        let cleaned = part.trim()
        // Remove surrounding quotes if they match
        if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || 
            (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
          cleaned = cleaned.slice(1, -1)
        }
        return cleaned
      })
      
      if (parts.length >= 2) {
        cards.push({
          question: parts[0],
          answer: parts.slice(1).join(separator) // Preserve original separator for multi-part answers
        })
      }
    }
    
    return cards
  }

  const handleFileUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      if (content) {
        try {
          const parsedCards = parseCSV(content)
          generatePreviewCards(parsedCards)
        } catch (error) {
          alert('Erreur lors de l\'analyse du fichier. Veuillez vérifier le format.')
          console.error('File parsing error:', error)
        }
      }
    }
    
    reader.onerror = () => {
      alert('Erreur de lecture du fichier. Veuillez réessayer.')
    }
    
    // Use UTF-8 encoding to preserve special characters
    reader.readAsText(file, 'UTF-8')
  }

  const handleTextImport = () => {
    if (!textInput.trim()) {
      alert('Veuillez entrer des données à importer')
      return
    }
    
    try {
      const parsedCards = parseCSV(textInput)
      generatePreviewCards(parsedCards)
    } catch (error) {
      alert('Erreur lors de l\'analyse du texte. Veuillez vérifier le format.')
      console.error('Text parsing error:', error)
    }
  }

  const generatePreviewCards = (parsedCards: Array<{question: string, answer: string}>) => {
    const newPreviewCards: Flashcard[] = parsedCards.map((card, index) => ({
      id: `import-${Date.now()}-${index}`,
      question: card.question,
      answer: card.answer,
      questionImage: 'https://pub-cdn.sider.ai/u/U024HZYZWEG/web-coder/68ef20feb6c48f161d365913/resource/5f100394-ea39-476e-afd8-22ba436fc8bc.jpg',
      answerImage: 'https://pub-cdn.sider.ai/u/U024HZYZWEG/web-coder/68ef20feb6c48f161d365913/resource/e493f6cd-ea52-466b-8a0c-86391e266611.jpg'
    }))
    
    setPreviewCards(newPreviewCards)
    setShowPreview(true)
  }

  const confirmImport = () => {
    if (previewCards.length === 0) return

    previewCards.forEach(card => {
      if (requiresValidation) {
        addPendingCard(card)
      } else {
        addCard(card)
      }
    })

    markAsModified?.()
    setShowPreview(false)
    setTextInput('')
    setPreviewCards([])

    alert(`${previewCards.length} flashcard(s) ${requiresValidation ? 'créée(s) avec succès et mise(s) en attente de validation' : 'créée(s) avec succès'} !`)
  }

  const cancelImport = () => {
    setShowPreview(false)
    setPreviewCards([])
    setTextInput('')
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800">Importer des flashcards</h3>
      </div>

      {/* Import Method Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setImportMethod('file')}
          className={`flex-1 py-3 text-center font-medium transition-colors ${
            importMethod === 'file'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <FileText className="w-5 h-5 mx-auto mb-1" />
          Fichier
        </button>
        <button
          onClick={() => setImportMethod('text')}
          className={`flex-1 py-3 text-center font-medium transition-colors ${
            importMethod === 'text'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Clipboard className="w-5 h-5 mx-auto mb-1" />
          Texte
        </button>
      </div>

      {/* File Import */}
      {importMethod === 'file' && (
        <div className="space-y-4">
          <div className="text-sm text-gray-600">
            <p className="mb-2">Formats supportés : CSV</p>
            <p>Format attendu : Chaque ligne doit contenir une question et une réponse séparées par une virgule, point-virgule ou tabulation.</p>
            <p className="mt-1">Exemple :</p>
            <code className="block bg-gray-100 p-2 rounded text-xs mt-1">
              "Question 1";"Réponse 1"<br/>
              "Question, avec virgule","Réponse, avec virgule"<br/>
              Question 3\tRéponse 3
            </code>
            <p className="mt-2 text-blue-600">
              ✓ Encodage UTF-8 supporté<br/>
              ✓ Caractères spéciaux préservés<br/>
              ✓ Guillemets gérés automatiquement
            </p>
          </div>
          
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) {
                handleFileUpload(file)
              }
            }}
            accept=".csv,.txt"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Upload className="w-5 h-5 mr-2" />
            Choisir un fichier
          </button>
        </div>
      )}

      {/* Text Import */}
      {importMethod === 'text' && (
        <div className="space-y-4">
          <div className="text-sm text-gray-600">
            <p className="mb-2">Collez vos données au format : une ligne par flashcard, avec question et réponse séparées par une virgule, point-virgule ou tabulation.</p>
            <p>Exemple :</p>
            <code className="block bg-gray-100 p-2 rounded text-xs mt-1">
              "Capital de la France";"Paris"<br/>
              "Capitale de l'Italie","Rome"<br/>
              "Capitale de l'Espagne"\t"Madrid"
            </code>
            <p className="mt-2 text-blue-600">
              ✓ Encodage UTF-8 supporté<br/>
              ✓ Caractères spéciaux préservés<br/>
              ✓ Guillemets gérés automatiquement
            </p>
          </div>
          
          <textarea
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
            rows={8}
            placeholder="Collez vos données ici..."
          />
          
          <button
            onClick={handleTextImport}
            className="w-full flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Clipboard className="w-5 h-5 mr-2" />
            Importer depuis le texte
          </button>
        </div>
      )}

      {/* Validation Option */}
      <div className="flex items-center space-x-3 pt-4 border-t border-gray-200">
        <input
          type="checkbox"
          id="importRequiresValidation"
          checked={requiresValidation}
          onChange={(e) => setRequiresValidation(e.target.checked)}
          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
        />
        <label htmlFor="importRequiresValidation" className="text-sm text-gray-700">
          Nécessite une validation
        </label>
        <span className="text-xs text-gray-500">
          (Les flashcards seront mises en attente de validation avant d'être ajoutées au deck)
        </span>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold text-gray-800">
                  Aperçu de l'import ({previewCards.length} flashcard(s))
                </h3>
                <button
                  onClick={cancelImport}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4 mb-6">
                {previewCards.map((card, index) => (
                  <div key={card.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-medium text-gray-700 mb-2">Question {index + 1}</h4>
                        <p className="text-sm text-gray-900 whitespace-pre-wrap">{card.question}</p>
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-700 mb-2">Réponse {index + 1}</h4>
                        <p className="text-sm text-gray-900 whitespace-pre-wrap">{card.answer}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end space-x-4 pt-4 border-t border-gray-200">
                <button
                  onClick={cancelImport}
                  className="px-6 py-2 bg-transparent border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={confirmImport}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Confirmer l'import
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
