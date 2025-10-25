/**
 * ImageStorageInfo - Component to display storage statistics and cleanup
 * Shows how many images are stored and provides cleanup options
 */

import React, { useState, useEffect, useRef } from 'react'
import { getStorageStats, clearAllImages, cleanupOrphanImages, exportImages, importImages, getAllReferencedImageIds } from '../../utils/imageStorage'
import { Database, Trash2, Wand2, Download, Upload } from 'lucide-react'
import { toast } from 'sonner'

export default function ImageStorageInfo() {
  const [stats, setStats] = useState<{ count: number; estimatedSize?: number } | null>(null)
  const [referencedCount, setReferencedCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadStats = async () => {
    try {
      const data = await getStorageStats()
      setStats(data)
      // Calculer rapidement le nombre d'IDs référencés
      const refs = getAllReferencedImageIds()
      setReferencedCount(refs.size)
    } catch (error) {
      console.error('Failed to load storage stats', error)
    }
  }

  useEffect(() => {
    loadStats()
  }, [])

  const handleClear = async () => {
    if (!window.confirm('Voulez-vous vraiment supprimer toutes les images stockées ? Cette action est irréversible.')) {
      return
    }

    setLoading(true)
    try {
      await clearAllImages()
      await loadStats()
      toast.success('Toutes les images ont été supprimées')
    } catch (error) {
      toast.error('Erreur lors de la suppression des images')
      console.error('Failed to clear images', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCleanupOrphans = async () => {
    setLoading(true)
    try {
      const res = await cleanupOrphanImages()
      await loadStats()
      if (res.deleted > 0) {
        toast.success(`${res.deleted} image${res.deleted > 1 ? 's' : ''} orpheline${res.deleted > 1 ? 's' : ''} supprimée${res.deleted > 1 ? 's' : ''}`)
      } else {
        toast.message('Aucune image orpheline trouvée')
      }
    } catch (e) {
      toast.error('Erreur lors du nettoyage des orphelines')
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async () => {
    setLoading(true)
    try {
      const map = await exportImages()
      const blob = new Blob([JSON.stringify(map)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `flashcards-images-${new Date().toISOString().slice(0,10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('Export des images prêt (JSON)')
    } catch (e) {
      toast.error("Échec de l'export des images")
    } finally {
      setLoading(false)
    }
  }

  const onPickImport = () => {
    fileInputRef.current?.click()
  }

  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true)
    try {
      const text = await file.text()
      const map = JSON.parse(text) as Record<string, string>
      const { imported } = await importImages(map, { preserveIds: true })
      await loadStats()
      toast.success(`${imported} image${imported > 1 ? 's' : ''} importée${imported > 1 ? 's' : ''}`)
    } catch (err) {
      toast.error("Fichier d'import invalide")
    } finally {
      setLoading(false)
      // reset input
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  if (!stats) {
    return null
  }

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3">
          <Database className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h4 className="text-sm font-medium text-blue-900">Stockage des images</h4>
            <p className="text-sm text-blue-700 mt-1">
              {stats.count} image{stats.count !== 1 ? 's' : ''} stockée{stats.count !== 1 ? 's' : ''} en haute qualité
            </p>
            <p className="text-xs text-blue-600 mt-1">
              Les images sont stockées dans IndexedDB pour une capacité illimitée et une qualité optimale
            </p>
            {referencedCount !== null && (
              <p className="text-xs text-blue-600 mt-1">
                {referencedCount} référencée{referencedCount !== 1 ? 's' : ''} dans vos cartes
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {stats.count > 0 && (
            <>
              <button
                onClick={handleCleanupOrphans}
                disabled={loading}
                className="flex items-center px-3 py-1.5 text-sm bg-amber-600 text-white rounded hover:bg-amber-700 disabled:opacity-50 transition-colors"
                title="Supprimer uniquement les images orphelines"
              >
                <Wand2 className="w-3 h-3 mr-1" />
                Orphelines
              </button>
              <button
                onClick={handleClear}
                disabled={loading}
                className="flex items-center px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 transition-colors"
                title="Supprimer toutes les images"
              >
                <Trash2 className="w-3 h-3 mr-1" />
                Tout vider
              </button>
            </>
          )}
          <button
            onClick={handleExport}
            disabled={loading || (stats.count ?? 0) === 0}
            className="flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 transition-colors"
            title="Exporter les images en JSON"
          >
            <Download className="w-3 h-3 mr-1" />
            Exporter
          </button>
          <button
            onClick={onPickImport}
            disabled={loading}
            className="flex items-center px-3 py-1.5 text-sm bg-gray-700 text-white rounded hover:bg-gray-800 disabled:opacity-50 transition-colors"
            title="Importer des images depuis un JSON"
          >
            <Upload className="w-3 h-3 mr-1" />
            Importer
          </button>
          <input ref={fileInputRef} type="file" accept="application/json" onChange={onImportFile} className="hidden" />
        </div>
      </div>
    </div>
  )
}
