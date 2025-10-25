/**
 * ResultsView - Results page with pie chart and categorized flashcards
 */

import React, { useState, useEffect } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { useFlashcards } from '../context/FlashcardsContext'
import type { AnswerKind, Flashcard } from '../types/flashcards'
import { toast } from 'sonner'
import { useSessionPersistence } from '../hooks/useSessionPersistence'
import { clearSessionProgress } from '../modules/session-exit/storage'
// import { useProgressStorage } from '../hooks/useProgressStorage'
import { incrementCompletionCount, updateLastSessionPercent } from '../utils/deckStats'

const ANSWER_COLORS: Record<AnswerKind, string> = {
  juste: '#10b981',
  revoir: '#f59e0b',
  faux: '#ef4444',
}

const ANSWER_LABELS: Record<AnswerKind, string> = {
  juste: 'Juste',
  revoir: 'À revoir',
  faux: 'Faux',
}

interface ResultsViewProps {
  onReturnToHome?: () => void
}

export default function ResultsView({ onReturnToHome }: ResultsViewProps) {
  const { deck, results, restart, mode, orderSeq, masteredCards, reset, startPartialReview, endPartialReview } = useFlashcards()
  const { deleteSession } = useSessionPersistence()
  // const { resetProgress } = useProgressStorage()
  const [selectedCard, setSelectedCard] = useState<Flashcard | null>(null)
  const [isPartialReview, setIsPartialReview] = useState(false)

  /**
   * Effet de nettoyage automatique de la progression au montage de la page des résultats
   * SEULEMENT si ce n'est PAS un mode de révision partielle
   * - Supprime toute sauvegarde de progression pour le deck actuel
   * - Garantit qu'un nouveau set commencera toujours à 0 après avoir terminé un set
   * - Incrémente le compteur de révisions complètes
   * - Sauvegarde le pourcentage de bonnes réponses
   */
  useEffect(() => {
    // Déterminer si la session est complète
    const answeredCount = results.filter((r) => r !== undefined && r !== null).length
    const isFull = mode === 'repeat'
      ? (masteredCards.size >= deck.cards.length && deck.cards.length > 0)
      : (answeredCount >= deck.cards.length && deck.cards.length > 0)

    setIsPartialReview(!isFull)
    
    if (isFull) {
      // Session complète: sauvegarder les stats et nettoyer la progression
      
      // 1. Calculer le pourcentage de bonnes réponses
      const total = deck.cards.length
      const correct = mode === 'repeat'
        ? masteredCards.size
        : results.filter((r) => r === 'juste').length
      const percent = total > 0 ? Math.round((correct / total) * 100) : 0
      
      // 2. Nettoyer d'abord uniquement la progression de session (pas le fallback global)
      // Mettre un verrou pour empêcher d'autres effets d'écriture (ex: FlashcardsContext) de recréer
      // immédiatement une entrée de session-progress plus faible qui écraserait notre fallback 100%.
      try {
        const lockKey = 'flashcards-session-progress-restore-lock'
        try {
          const rawLock = localStorage.getItem(lockKey)
          const lockMap = rawLock ? JSON.parse(rawLock) : {}
          lockMap[deck.id] = true
          localStorage.setItem(lockKey, JSON.stringify(lockMap))
        } catch {}

        // Clear exact session-exit saved session
        clearSessionProgress(deck.id)

        // Supprimer l'entrée spécifique dans flashcards-session-progress pour forcer l'accueil à utiliser le fallback 100%
        try {
          const sessionRaw = localStorage.getItem('flashcards-session-progress')
          if (sessionRaw) {
            const map = JSON.parse(sessionRaw)
            if (map && map[deck.id] !== undefined) {
              delete map[deck.id]
              localStorage.setItem('flashcards-session-progress', JSON.stringify(map))
            }
          }
        } catch {}

        deleteSession(deck.id)

        // Retirer le verrou pour ce deck
        try {
          const rawLock2 = localStorage.getItem(lockKey)
          if (rawLock2) {
            const lockMap2 = JSON.parse(rawLock2)
            if (lockMap2 && lockMap2[deck.id]) {
              delete lockMap2[deck.id]
              // Remove key entirely if empty
              if (Object.keys(lockMap2).length === 0) {
                localStorage.removeItem(lockKey)
              } else {
                localStorage.setItem(lockKey, JSON.stringify(lockMap2))
              }
            }
          }
        } catch {}
      } catch (e) {
        console.error('Erreur de nettoyage de session:', e)
      }

      // 3. Sauvegarder les stats durables (persistantes au refresh)
      updateLastSessionPercent(deck.id, percent)
      incrementCompletionCount(deck.id)

      // 4. Mettre à jour la progression globale (fallback de l'accueil) à 100%
      try {
        // flashcards-results: pour l'affichage du score de la dernière session
        const rawResults = localStorage.getItem('flashcards-results')
        const percentMap: Record<string, number> = rawResults ? JSON.parse(rawResults) : {}
        percentMap[deck.id] = percent
        localStorage.setItem('flashcards-results', JSON.stringify(percentMap))

        // flashcards-progress: pour le badge de progression (fallback post-session)
        const rawProgress = localStorage.getItem('flashcards-progress')
        let arr: Array<{ deckId: string; viewed: number; total: number }> = rawProgress ? JSON.parse(rawProgress) : []
        if (!Array.isArray(arr)) arr = []
        const entry = { deckId: deck.id, viewed: total, total }
        const idx = arr.findIndex((p) => p.deckId === deck.id)
        if (idx >= 0) arr[idx] = entry
        else arr.push(entry)
        localStorage.setItem('flashcards-progress', JSON.stringify(arr))
      } catch (e) {
        console.error('Erreur de mise à jour de la progression à 100%:', e)
      }

      // 5. Notifier l'accueil pour un rafraîchissement immédiat
      window.dispatchEvent(new Event('flashcards-updated'))
      
      console.log(`Session complète terminée pour ${deck.id}: ${percent}% de réponses justes, compteur incrémenté`)
    } else {
      console.log(`Mode révision partielle détecté, pas de sauvegarde des stats pour ${deck.id}`)
    }
  }, [deck.id, deck.cards.length, results.length, mode, masteredCards, deleteSession, results])

  /**
   * Lance une revue partielle avec seulement les cartes "À revoir" ou "Faux"
   * - Ne modifie pas le set global (deck de base).
   * - Démarre une session temporaire filtrée via des indices.
   */
  const handlePartialReview = () => {
    // Construire une table de correspondance "index absolu de carte" -> "réponse"
    // Les résultats sont indexés par la position de session (orderSeq). On les mappe aux indices absolus.
    const resultsByAbsIndex: Record<number, AnswerKind> = {}
    for (let i = 0; i < orderSeq.length; i++) {
      const absIdx = orderSeq[i]
      const kind = results[i]
      if (kind) resultsByAbsIndex[absIdx] = kind
    }

    // Indices à réviser: ceux marqués "revoir" ou "faux"
    const indicesToReview: number[] = []
    for (const [absIdxStr, kind] of Object.entries(resultsByAbsIndex)) {
      const absIdx = Number(absIdxStr)
      if (kind === 'revoir' || kind === 'faux') {
        // sécuriser la présence de la carte
        if (deck.cards[absIdx]) indicesToReview.push(absIdx)
      }
    }

    if (indicesToReview.length === 0) {
      alert('Aucune carte à revoir ! Toutes les cartes sont marquées comme "Juste".')
      return
    }

    // La progression est déjà supprimée par l'effet au montage
    // Démarrer une session filtrée sans modifier le set global
    startPartialReview(indicesToReview)
    reset()

    // Message d'information rassurant
    toast.info('Revue partielle: seules les cartes "À revoir" ou "Faux" seront affichées. Toutes vos cartes restent enregistrées.')
  }

  const chartData = Object.entries(ANSWER_COLORS).map(([kind, color]) => {
    let count: number
    
    if (mode === 'repeat') {
      // En mode répétition, compter les cartes maîtrisées comme "juste"
      if (kind === 'juste') {
        count = masteredCards.size
      } else {
        // Pour les autres catégories, compter les réponses correspondantes
        count = results.filter(r => r === kind).length
      }
    } else {
      count = results.filter(r => r === kind).length
    }
    
    return {
      name: ANSWER_LABELS[kind as AnswerKind],
      value: count,
      color,
    }
  })

  const cardsByKind: Record<AnswerKind, Flashcard[]> = {
    juste: [],
    revoir: [],
    faux: [],
  }

  // Trier les cartes dans l'ordre de défilement
  const presentationOrder = mode === 'repeat' 
    ? Array.from({ length: deck.cards.length }, (_, i) => i)
    : orderSeq

  presentationOrder.forEach((cardIndex) => {
    const card = deck.cards[cardIndex]
    let kind: AnswerKind | undefined = results[cardIndex]
    
    // En mode répétition, utiliser le statut final de la carte
    if (mode === 'repeat') {
      if (masteredCards.has(card.id)) {
        kind = 'juste'
      } else if (kind) {
        // Garder la dernière réponse si elle existe
        kind = kind
      }
    }
    
    if (kind) {
      cardsByKind[kind].push(card)
    }
  })

  const handleQuit = () => {
    if (window.confirm('Voulez-vous vraiment retourner à l\'accueil ?')) {
      // Cette action sera gérée par le composant parent Home
      window.location.reload() // Solution simple pour revenir à l'accueil
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 p-4">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-center text-gray-800 mb-8">Résultats</h1>

        {/* Pie Chart */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">Répartition des réponses</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                outerRadius={100}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Three columns for each answer kind */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {(Object.entries(cardsByKind) as [AnswerKind, Flashcard[]][]).map(([kind, cards]) => {
            // Calculate percentage for this category
            const totalCards = mode === 'repeat' ? deck.cards.length : results.length
            const percentage = totalCards > 0 ? Math.round((cards.length / totalCards) * 100) : 0
            
            return (
              <div key={kind} className="bg-white rounded-xl shadow-md p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold flex items-center">
                    <span 
                      className="w-3 h-3 rounded-full mr-2"
                      style={{ backgroundColor: ANSWER_COLORS[kind] }}
                    />
                    {ANSWER_LABELS[kind]}
                  </h3>
                  <div className="text-right">
                    <div className="text-2xl font-bold" style={{ color: ANSWER_COLORS[kind] }}>
                      {percentage}%
                    </div>
                    <div className="text-sm text-gray-500">
                      {cards.length} carte{cards.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                
                {/* Progress bar for visual representation */}
                <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
                  <div 
                    className="h-2 rounded-full transition-all duration-500"
                    style={{ 
                      width: `${percentage}%`,
                      backgroundColor: ANSWER_COLORS[kind]
                    }}
                  />
                </div>
                
                <div className="space-y-3">
                  {cards.map((card, index) => (
                    <div 
                      key={`${card.id}-${index}`}
                      className="border border-gray-200 rounded-lg p-3 hover:bg-gray-50 cursor-pointer transition-colors"
                      onClick={() => setSelectedCard(card)}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{card.question}</p>
                          <p className="text-sm text-gray-500 truncate">{card.answer}</p>
                        </div>
                        <div className="flex-shrink-0">
                          <img 
                            src={card.answerImage} 
                            alt="Réponse" 
                            className="w-10 h-10 object-cover rounded"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row justify-center gap-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <button 
              onClick={() => { 
                endPartialReview(); 
                // La progression est déjà supprimée par l'effet au montage
                restart(); 
              }}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
            >
              Recommencer
            </button>
            <button 
              onClick={handlePartialReview}
              className="px-6 py-3 bg-amber-500 text-white rounded-lg hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 transition-colors"
            >
              Revue partielle
            </button>
          </div>
          <button 
            onClick={onReturnToHome}
            className="px-6 py-3 bg-transparent border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300 focus:ring-offset-2 transition-colors"
          >
            Retour à l'accueil
          </button>
        </div>

        {/* Info note about partial review persistence */}
        <p className="mt-4 text-center text-sm text-gray-600">
          Astuce: en revue partielle, seules les cartes « À revoir » ou « Faux » sont affichées.
          Vos autres cartes, notamment celles marquées « Juste », restent toutes enregistrées dans le set.
        </p>
      </div>

      {/* Modal for card detail */}
      {selectedCard && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold text-gray-800">Détail de la flashcard</h3>
                <button
                  onClick={() => setSelectedCard(null)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  ×
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Question</h4>
                  <p className="text-gray-700">{selectedCard.question}</p>
                </div>
                
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Réponse</h4>
                  <p className="text-gray-700">{selectedCard.answer}</p>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Image de la réponse</h4>
                  <img 
                    src={selectedCard.answerImage} 
                    alt="Réponse" 
                    className="w-full h-48 object-cover rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}