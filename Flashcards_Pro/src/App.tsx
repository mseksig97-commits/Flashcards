/**
 * Main application component with routing
 */

import { HashRouter, Route, Routes, Navigate } from 'react-router'
import HomePage from './pages/Home'
import Settings from './pages/Settings'
import { FlashcardsProvider } from './context/FlashcardsContext'
import { Toaster } from 'sonner'
import { useEffect, Suspense, lazy } from 'react'
import { cleanupAllStorage } from './utils/cleanStorage'
import ErrorBoundary from './components/ErrorBoundary'
import { logger } from './utils/logger'
import { storage } from './utils/storage'
import { cache } from './utils/cache'

export default function App() {
  // Nettoyage agressif au chargement de l'application
  useEffect(() => {
    console.log('🚀 Application démarrée - Nettoyage du stockage...')
    cleanupAllStorage()
    console.log('🧹 Stockage nettoyé')
  }, [])

  return (
    <ErrorBoundary>
      <HashRouter>
        <FlashcardsProvider>
          <Suspense fallback={
            <div className="flex items-center justify-center min-h-screen">
              <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          }>
            <Routes>
              {/* Redirection de la racine vers /accueil */}
              <Route path="/" element={<Navigate to="/accueil" replace />} />
              <Route path="/accueil" element={<HomePage />} />
              <Route path="/flashcards" element={<HomePage />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </Suspense>
          {/* Global toaster for success/error notifications */}
          <Toaster position="top-right" richColors closeButton />
        </FlashcardsProvider>
      </HashRouter>
    </ErrorBoundary>
  )
}