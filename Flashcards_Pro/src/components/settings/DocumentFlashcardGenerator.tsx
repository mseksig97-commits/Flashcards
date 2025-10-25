/**
 * DocumentFlashcardGenerator
 * UI to upload a PDF/DOCX and request server-side AI generation of flashcards.
 * - Frontend sends FormData(file, count) to a configurable endpoint (default: /api/generate-flashcards)
 * - Normalizes server responses into an internal preview model
 * - Applies a single DEFAULT_IMAGE_URL to both questionImage and answerImage
 * - Provides a dev "mock mode" to verify UI without a backend (useful if 404)
 *
 * UX:
 * - Collapsible card with upload, count, endpoint field (advanced), and generate button
 * - Clear errors with likely server causes, and a quick action to enable mock mode after 404
 * - Editable preview and actions to add all or single items to "pending validation"
 */

import React, { useState, useRef } from 'react'
import { useFlashcards } from '../../context/FlashcardsContext'
import { FileText, Upload, Edit, Trash2, Plus, Download } from 'lucide-react'
import type { Flashcard } from '../../types/flashcards'

/**
 * GeneratedFlashcard - Preview model for generated items before adding to pending validation
 */
interface GeneratedFlashcard {
  id: string
  question: string
  answer: string
  questionImage: string
  answerImage: string
}

/** Default image used for every generated flashcard (question and answer) */
const DEFAULT_IMAGE_URL =
  'https://pub-cdn.sider.ai/u/U024HZYZWEG/web-coder/68ef20feb6c48f161d365913/resource/34e882bf-7e79-44f0-aa2f-62cd54c136a5.jpg'

/**
 * pickArrayFromServer - Extract an array from various server envelope shapes
 */
function pickArrayFromServer(payload: any): any[] {
  if (!payload) return []
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload.flashcards)) return payload.flashcards
  if (Array.isArray(payload.items)) return payload.items
  if (Array.isArray(payload.data)) return payload.data
  if (Array.isArray(payload.result)) return payload.result
  return []
}

/**
 * normalizeServerFlashcards - Validate/normalize server payload into GeneratedFlashcard[]
 * - Applies DEFAULT_IMAGE_URL to both questionImage and answerImage
 */
function normalizeServerFlashcards(items: any[]): GeneratedFlashcard[] {
  if (!Array.isArray(items)) return []
  return items
    .filter((it) => it && typeof it.question === 'string' && typeof it.answer === 'string')
    .map((it, index) => ({
      id: typeof it.id === 'string' && it.id.trim() ? it.id : `generated-${Date.now()}-${index}`,
      question: it.question,
      answer: it.answer,
      questionImage: DEFAULT_IMAGE_URL,
      answerImage: DEFAULT_IMAGE_URL,
    }))
}

/**
 * createMockFlashcards - Produce simple mock data for development and UI validation without backend
 */
function createMockFlashcards(count: number, fileName?: string): GeneratedFlashcard[] {
  const safeCount = Math.max(1, Math.min(50, count || 5))
  const base = (fileName || 'document.pdf').replace(/\.[^.]+$/, '')
  return Array.from({ length: safeCount }).map((_, i) => ({
    id: `mock-${Date.now()}-${i}`,
    question: `Q${i + 1}: Key concept from "${base}"`,
    answer: `A${i + 1}: Concise explanation derived from "${base}" content.`,
    questionImage: DEFAULT_IMAGE_URL,
    answerImage: DEFAULT_IMAGE_URL,
  }))
}

/**
 * toFriendlyServerError - Convert HTTP errors to actionable messages
 */
async function toFriendlyServerError(res: Response): Promise<string> {
  let serverMessage = ''
  try {
    const maybeJson = await res.clone().json()
    serverMessage = maybeJson?.error || maybeJson?.message || ''
  } catch {
    try {
      serverMessage = await res.clone().text()
    } catch {
      // ignore
    }
  }

  if (res.status === 404) {
    return (
      serverMessage ||
      "Endpoint introuvable (404). Assurez-vous que l'URL est correcte et que votre serveur expose l'API demandée."
    )
  }
  if (res.status === 0) {
    return (
      serverMessage ||
      'Impossible de contacter le serveur. Vérifiez le réseau, CORS, et que le backend est démarré.'
    )
  }
  return serverMessage || `Erreur serveur (${res.status}).`
}

/**
 * DocumentFlashcardGenerator - Collapsible card to upload document and generate flashcards via backend
 */
export default function DocumentFlashcardGenerator({
  markAsModified,
}: {
  markAsModified?: () => void
}) {
  const { addPendingCard } = useFlashcards()

  // UI state
  const [isExpanded, setIsExpanded] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [flashcardCount, setFlashcardCount] = useState(5)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedFlashcards, setGeneratedFlashcards] = useState<GeneratedFlashcard[]>([])
  const [editingCard, setEditingCard] = useState<GeneratedFlashcard | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [apiEndpoint, setApiEndpoint] = useState<string>('/api/generate-flashcards')
  const [devMock, setDevMock] = useState<boolean>(false)
  const [showMockHelp, setShowMockHelp] = useState<boolean>(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  /**
   * handleFileChange - Validate file type (PDF/DOCX) and keep it in state
   */
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      // Types MIME plus permissifs pour différents navigateurs
      const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword', // .doc
        'application/octet-stream', // Certains PDF
      ]
      
      // Validation par extension de fichier en complément
      const allowedExtensions = ['.pdf', '.docx', '.doc']
      const fileExtension = selectedFile.name.toLowerCase().slice(selectedFile.name.lastIndexOf('.'))
      
      const isValidType = allowedTypes.includes(selectedFile.type) || 
                         allowedExtensions.includes(fileExtension) ||
                         selectedFile.type === '' // Certains navigateurs ne rapportent pas le type
      
      if (!isValidType) {
        setErrorMsg('Veuillez sélectionner un fichier PDF ou Word (.pdf, .doc, .docx)')
        // Réinitialiser l'input pour permettre de reselectionner le même fichier
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        return
      }
      
      setErrorMsg(null)
      setFile(selectedFile)
    }
  }

  /**
   * handleGenerate - Send file + count to backend (or generate mock data when devMock enabled)
   */
  const handleGenerate = async () => {
    if (!file && !devMock) {
      setErrorMsg('Veuillez sélectionner un fichier')
      return
    }
    if (flashcardCount < 1 || flashcardCount > 50) {
      setErrorMsg('Veuillez saisir un nombre de flashcards entre 1 et 50')
      return
    }

    setErrorMsg(null)
    setIsGenerating(true)
    setShowMockHelp(false)

    try {
      // Dev mock mode: generate local data, no server call
      if (devMock) {
        const mocks = createMockFlashcards(flashcardCount, file?.name)
        setGeneratedFlashcards(mocks)
        return
      }

      // Build form data and call the configured endpoint
      const formData = new FormData()
      if (file) formData.append('file', file)
      formData.append('count', String(flashcardCount))

      const res = await fetch(apiEndpoint, {
        method: 'POST',
        body: formData,
      })

      if (!res.ok) {
        const friendly = await toFriendlyServerError(res)
        if (res.status === 404) setShowMockHelp(true)
        throw new Error(friendly)
      }

      const payload = await res.json()
      const candidates = pickArrayFromServer(payload)
      const normalized = normalizeServerFlashcards(candidates)

      if (!normalized.length) {
        setGeneratedFlashcards([])
        setErrorMsg(
          "Aucune flashcard n'a été générée. Le serveur doit renvoyer une liste d’objets { question, answer }."
        )
        return
      }

      setGeneratedFlashcards(normalized)
    } catch (error: any) {
      setGeneratedFlashcards([])
      setErrorMsg(error?.message || 'Erreur lors de la génération des flashcards.')
    } finally {
      setIsGenerating(false)
    }
  }

  /**
   * handleEditCard - Switch card row into edit mode
   */
  const handleEditCard = (card: GeneratedFlashcard) => {
    setEditingCard(card)
  }

  /**
   * handleSaveEdit - Persist edits to the list
   */
  const handleSaveEdit = () => {
    if (editingCard) {
      setGeneratedFlashcards((prev) => prev.map((c) => (c.id === editingCard.id ? editingCard : c)))
      setEditingCard(null)
    }
  }

  /**
   * handleDeleteCard - Remove a generated card from preview list
   */
  const handleDeleteCard = (id: string) => {
    setGeneratedFlashcards((prev) => prev.filter((c) => c.id !== id))
  }

  /**
   * handleAddAllToPending - Push all generated cards to "pending validation"
   */
  const handleAddAllToPending = () => {
    if (!generatedFlashcards.length) return

    generatedFlashcards.forEach((card) => {
      const toAdd: Flashcard = {
        id: card.id,
        question: card.question,
        answer: card.answer,
        questionImage: card.questionImage,
        answerImage: card.answerImage,
      }
      addPendingCard(toAdd)
    })

    markAsModified?.()
    alert(`${generatedFlashcards.length} flashcards ont été ajoutées en attente de validation !`)
    setGeneratedFlashcards([])
    setFile(null)
    setFlashcardCount(5)
  }

  /**
   * handleAddSingleToPending - Push one card to "pending validation"
   */
  const handleAddSingleToPending = (card: GeneratedFlashcard) => {
    const toAdd: Flashcard = {
      id: card.id,
      question: card.question,
      answer: card.answer,
      questionImage: card.questionImage,
      answerImage: card.answerImage,
    }
    addPendingCard(toAdd)
    markAsModified?.()
    setGeneratedFlashcards((prev) => prev.filter((c) => c.id !== card.id))
    alert('Flashcard ajoutée en attente de validation !')
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between text-left"
      >
        <div className="flex items-center space-x-3">
          <FileText className="w-6 h-6 text-blue-600" />
          <div>
            <h3 className="text-lg font-semibold text-gray-800">
              Générer automatiquement à partir d'un document
            </h3>
            <p className="text-sm text-gray-600">
              Téléchargez un PDF ou Word, et laissez l'IA générer des flashcards pertinentes.
            </p>
          </div>
        </div>
        <div className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
          <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {isExpanded && (
        <div className="mt-6 space-y-6">
          {/* Error message */}
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
              <div className="flex items-start justify-between">
                <p className="pr-3">{errorMsg}</p>
                {showMockHelp && (
                  <button
                    onClick={() => {
                      setDevMock(true)
                      // Trigger generation immediately with mocks to validate UI
                      void handleGenerate()
                    }}
                    className="ml-3 flex-shrink-0 px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700"
                    title="Utiliser des données simulées"
                  >
                    Mode simulé
                  </button>
                )}
              </div>
              {showMockHelp && (
                <p className="mt-2 text-xs text-red-800">
                  Astuce: activez le mode simulé pour tester l'interface sans backend, ou
                  renseignez l'URL complète de votre API ci-dessous.
                </p>
              )}
            </div>
          )}

          {/* Upload + count */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Document source (PDF ou Word)
              </label>
              <div className="flex items-center space-x-4">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {file ? 'Changer le fichier' : 'Sélectionner un fichier'}
                </button>
                {file && (
                  <div className="flex items-center space-x-2 text-sm text-gray-700">
                    <FileText className="w-4 h-4" />
                    <span className="truncate max-w-[200px]">{file.name}</span>
                    <span className="text-gray-500">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de flashcards à générer
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={flashcardCount}
                onChange={(e) => setFlashcardCount(Number(e.target.value))}
                className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="5"
              />
              <p className="text-xs text-gray-500 mt-1">Entre 1 et 50 flashcards</p>
            </div>

            {/* Advanced: Endpoint + mock mode */}
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Server endpoint (avancé)
                  </label>
                  <input
                    type="text"
                    value={apiEndpoint}
                    onChange={(e) => setApiEndpoint(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="/api/generate-flashcards ou https://votre-serveur/api/generate-flashcards"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">
                    Si votre serveur tourne ailleurs (port/domain), indiquez l'URL complète. Assurez-vous
                    que CORS est configuré si domaine différent.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    id="devMock"
                    type="checkbox"
                    checked={devMock}
                    onChange={(e) => setDevMock(e.target.checked)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="devMock" className="text-sm text-gray-700">
                    Mode simulé (dev)
                  </label>
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={(!!file === false && !devMock) || isGenerating}
              className="flex items-center px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {isGenerating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Génération en cours...
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5 mr-2" />
                  Générer les flashcards
                </>
              )}
            </button>
          </div>

          {/* Generated preview */}
          {generatedFlashcards.length > 0 && (
            <div className="border-t pt-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-800">
                  Flashcards générées ({generatedFlashcards.length})
                </h4>
                <button
                  onClick={handleAddAllToPending}
                  className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Tout ajouter en attente
                </button>
              </div>

              <div className="space-y-4">
                {generatedFlashcards.map((card) => {
                  // Use IndexedDB storage to support large, high-quality images
                  const handleFileToDataUrl = async (file: File): Promise<string> => {
                    const { storeImage } = await import('../../utils/imageStorage')
                    return storeImage(file)
                  }

                  return (
                  <div key={card.id} className="border border-gray-200 rounded-lg p-4">
                    {editingCard?.id === card.id ? (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Question</label>
                          <textarea
                            value={editingCard.question}
                            onChange={(e) =>
                              setEditingCard((prev) => (prev ? { ...prev, question: e.target.value } : null))
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            rows={2}
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Image question (recto)</label>
                          <div className="space-y-2">
                            <input
                              type="url"
                              value={editingCard.questionImage}
                              onChange={(e) =>
                                setEditingCard((prev) => (prev ? { ...prev, questionImage: e.target.value } : null))
                              }
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              placeholder="URL de l'image"
                            />
                            <div className="flex items-center gap-3">
                              <label className="text-sm text-gray-600">ou importer</label>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0]
                                  if (file) {
                                    try {
                                      const dataUrl = await handleFileToDataUrl(file)
                                      setEditingCard((prev) => (prev ? { ...prev, questionImage: dataUrl } : null))
                                    } catch {}
                                  }
                                }}
                                className="text-sm"
                              />
                            </div>
                            {editingCard.questionImage && (
                              <img
                                src={editingCard.questionImage}
                                alt="Question"
                                loading="lazy"
                                className="w-32 h-32 object-cover rounded border"
                              />
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Réponse</label>
                          <textarea
                            value={editingCard.answer}
                            onChange={(e) =>
                              setEditingCard((prev) => (prev ? { ...prev, answer: e.target.value } : null))
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            rows={3}
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Image réponse (verso)</label>
                          <div className="space-y-2">
                            <input
                              type="url"
                              value={editingCard.answerImage}
                              onChange={(e) =>
                                setEditingCard((prev) => (prev ? { ...prev, answerImage: e.target.value } : null))
                              }
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              placeholder="URL de l'image"
                            />
                            <div className="flex items-center gap-3">
                              <label className="text-sm text-gray-600">ou importer</label>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0]
                                  if (file) {
                                    try {
                                      const dataUrl = await handleFileToDataUrl(file)
                                      setEditingCard((prev) => (prev ? { ...prev, answerImage: dataUrl } : null))
                                    } catch {}
                                  }
                                }}
                                className="text-sm"
                              />
                            </div>
                            {editingCard.answerImage && (
                              <img
                                src={editingCard.answerImage}
                                alt="Réponse"
                                loading="lazy"
                                className="w-32 h-32 object-cover rounded border"
                              />
                            )}
                          </div>
                        </div>
                        <div className="flex justify-end space-x-2">
                          <button
                            onClick={() => setEditingCard(null)}
                            className="px-4 py-2 bg-transparent border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                          >
                            Annuler
                          </button>
                          <button
                            onClick={handleSaveEdit}
                            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                          >
                            Sauvegarder
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between">
                        <div className="flex-1 space-y-3">
                          <div className="mb-3">
                            <h5 className="font-medium text-gray-900 mb-1">Question</h5>
                            <p className="text-gray-700">{card.question}</p>
                            {card.questionImage && (
                              <img
                                src={card.questionImage}
                                alt="Question"
                                loading="lazy"
                                className="mt-2 w-32 h-32 object-cover rounded border"
                              />
                            )}
                          </div>
                          <div>
                            <h5 className="font-medium text-gray-900 mb-1">Réponse</h5>
                            <p className="text-gray-700">{card.answer}</p>
                            {card.answerImage && (
                              <img
                                src={card.answerImage}
                                alt="Réponse"
                                loading="lazy"
                                className="mt-2 w-32 h-32 object-cover rounded border"
                              />
                            )}
                          </div>
                        </div>
                        <div className="flex space-x-2 ml-4">
                          <button
                            onClick={() => handleEditCard(card)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteCard(card.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleAddSingleToPending(card)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Ajouter en attente"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
                })}
              </div>
            </div>
          )}

          {/* Information Notice */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="text-sm text-blue-700">
                <p className="font-medium">Intégration IA via backend</p>
                <p className="mt-1">
                  Le frontend envoie le fichier et le nombre souhaité à
                  <span className="font-mono"> /api/generate-flashcards</span>. Votre serveur doit
                  extraire le texte, appeler OpenAI, puis renvoyer un JSON contenant une liste
                  d’objets au minimum sous la forme <span className="font-mono">{'{'} question, answer {'}'}</span>.
                  Une image par défaut unique est appliquée automatiquement côté client.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
