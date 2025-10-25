/**
 * StorageCleanup - Composant pour nettoyer le localStorage et supprimer les decks temporaires
 */

import React from 'react'
import { Trash2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { clearAllImages } from '../../utils/imageStorage'

interface StorageCleanupProps {
  onCleanupComplete?: () => void
}

/**
 * Composant pour nettoyer le stockage et supprimer les decks temporaires
 */
export default function StorageCleanup({ onCleanupComplete }: StorageCleanupProps) {
  /**
   * Nettoyer le localStorage et supprimer les decks temporaires
   */
  const handleCleanup = () => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer tous les decks temporaires ? Cette action est irréversible.')) {
      try {
        // Charger les decks actuels
        const storedDecks = localStorage.getItem('flashcards-decks')
        if (storedDecks) {
          const decks = JSON.parse(storedDecks)
          
          // Filtrer pour ne garder que le deck Favoris et les decks utilisateur légitimes
          const cleanedDecks = decks.filter((deck: any) => 
            deck.id === 'favorites' || 
            (deck.name && deck.name !== 'Test' && !deck.id.includes('default'))
          )
          
          // Sauvegarder les decks nettoyés
          localStorage.setItem('flashcards-decks', JSON.stringify(cleanedDecks))
          
          // Déclencher un événement pour rafraîchir l'interface
          window.dispatchEvent(new Event('flashcards-updated'))
          
          toast.success('Nettoyage terminé - les decks temporaires ont été supprimés')
        } else {
          toast.info('Aucun deck trouvé à nettoyer')
        }
        
        onCleanupComplete?.()
      } catch (error) {
        console.error('Erreur lors du nettoyage:', error)
        toast.error('Erreur lors du nettoyage des données')
      }
    }
  }

  /**
   * Réinitialiser complètement l'application
   */
  const handleResetAll = async () => {
    if (window.confirm('ATTENTION : Cette action va supprimer TOUTES vos données (decks, favoris, progression, images). Êtes-vous absolument sûr ?')) {
      try {
        // Supprimer toutes les données connues de l'application (clés locales)
        const keysToRemove = [
          // Decks et cartes
          'flashcards-decks',
          'flashcards-deck',
          'flashcards-pending',
          'flashcards-mastered',
          // Favoris
          'flashcards-favorites',
          // États de session et reprises
          'flashcards-session-state',
          'flashcards-session-progress',
          'flashcards-session-exit',
          'flashcards-session-resume',
          'flashcards-sessions',
          'flashcards-session', // legacy
          // Progressions agrégées
          'flashcards-progress',
          'flashcards-deck-progress',
          // Résultats
          'flashcards-results',
        ] as const

        keysToRemove.forEach((key) => localStorage.removeItem(key))

        // Nettoyer les images (IndexedDB/mémoire)
        try {
          await clearAllImages()
        } catch (e) {
          // Non bloquant
        }

        // Déclencher les événements de mise à jour
        window.dispatchEvent(new Event('flashcards-updated'))
        window.dispatchEvent(new Event('storage'))

        toast.success('Réinitialisation complète effectuée')
        onCleanupComplete?.()

        // Recharger la page pour appliquer les changements
        setTimeout(() => window.location.reload(), 800)
      } catch (error) {
        console.error('Erreur lors de la réinitialisation:', error)
        toast.error('Erreur lors de la réinitialisation')
      }
    }
  }

  return (
    <div className="space-y-4 p-6 border border-slate-200 rounded-lg bg-slate-50">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-amber-500" />
        <h3 className="text-lg font-semibold text-slate-900">Nettoyage du stockage</h3>
      </div>
      
      <div className="space-y-3">
        <p className="text-sm text-slate-600">
          Si des decks temporaires comme "Test" apparaissent, vous pouvez les supprimer ici.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleCleanup}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors"
            type="button"
          >
            <Trash2 className="w-4 h-4" />
            Nettoyer les decks temporaires
          </button>
          
          <button
            onClick={handleResetAll}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            type="button"
          >
            <AlertTriangle className="w-4 h-4" />
            Tout réinitialiser
          </button>
        </div>
        
        <p className="text-xs text-slate-500">
          Le deck "Favoris" sera préservé lors du nettoyage. La réinitialisation complète supprime toutes les données.
        </p>
      </div>
    </div>
  )
}