/**
 * StudyScreen - Main study interface with flashcard display and controls
 * - Displays the flashcard, progress, and control buttons
 * - Provides a keyboard shortcuts help modal and a floating help button (top-right)
 * - Implements keyboard shortcuts by dispatching native click events to buttons to ensure identical event cascades
 */

import React, { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router';
import { useFlashcards } from '../context/FlashcardsContext';
import ModeSelector from './controls/ModeSelector';
import Flashcard from './Flashcard/Flashcard';
import StudyProgress from './Progress/StudyProgress';
import AnswerButtons from './controls/AnswerButtons';
import NavButtons from './controls/NavButtons';
import FeedbackOverlay from './FeedbackOverlay';
import { HelpCircle, Settings } from 'lucide-react';
import { useProgressStorage } from '../hooks/useProgressStorage'
import { toast } from 'sonner';
import { saveSessionProgress, clearSessionProgress } from '../modules/session-exit/storage';
import { useAutoResume } from '../modules/session-exit/useAutoResume';

/**
 * StudyScreen component
 * Renders the main studying UI with keyboard shortcuts and help modal
 */
export default function StudyScreen() {
  const { current, answer, currentIndex, next, prev, reset, deck, results, orderSeq, restartFromPosition } = useFlashcards();
  const { saveProgress, resetProgress, getProgress } = useProgressStorage();
  const navigate = useNavigate();
  // Auto-resume previously saved session (no UI changes)
  useAutoResume(deck.id);


  // Refs used to dispatch native clicks and to scope DOM queries
  const screenRef = useRef<HTMLDivElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);

  // UI states
  const [isAnswering, setIsAnswering] = useState(false);
  const [transitionKey, setTransitionKey] = useState(0);
  const [feedbackType, setFeedbackType] = useState<'faux' | 'revoir' | 'juste' | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const feedbackTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  // Snapshot des données de progression AVANT le démarrage/résumé de la session
  // pour pouvoir les restaurer si l'utilisateur quitte SANS sauvegarder.
  const prevSessionEntryRef = useRef<any | null>(null)
  const prevGlobalProgressEntryRef = useRef<{ deckId: string; viewed: number; total: number } | null>(null)

  // Capturer l'état précédent à l'arrivée sur l'écran d'étude ou lors d'un changement de deck
  useEffect(() => {
    try {
      // Sauvegarder l'entrée de flashcards-session-progress pour ce deck (si elle existe)
      const sessionRaw = localStorage.getItem('flashcards-session-progress')
      if (sessionRaw) {
        const map = JSON.parse(sessionRaw)
        prevSessionEntryRef.current = map?.[deck.id] ?? null
      } else {
        prevSessionEntryRef.current = null
      }

      // Sauvegarder l'entrée de flashcards-progress (viewed/total) pour ce deck (si elle existe)
      const globalRaw = localStorage.getItem('flashcards-progress')
      if (globalRaw) {
        const arr = JSON.parse(globalRaw)
        if (Array.isArray(arr)) {
          const found = arr.find((x: any) => x?.deckId === deck.id)
          prevGlobalProgressEntryRef.current = found ? { deckId: found.deckId, viewed: found.viewed || 0, total: found.total || 0 } : null
        } else {
          prevGlobalProgressEntryRef.current = null
        }
      } else {
        prevGlobalProgressEntryRef.current = null
      }
    } catch (e) {
      console.error('Erreur lors de la capture de la progression précédente:', e)
      prevSessionEntryRef.current = null
      prevGlobalProgressEntryRef.current = null
    }
  }, [deck.id])

  // S'assurer que le snapshot précédent est écrit AVANT les effets passifs du contexte (qui sauvegardent en continu)
  useLayoutEffect(() => {
    try {
      // Marquer la session active immédiatement (avant effets passifs)
      try { sessionStorage.setItem('flashcards-active-study', deck.id) } catch {}

      const prevKey = 'flashcards-session-progress-prev'
      const prevRaw = localStorage.getItem(prevKey)
      const prevMap: Record<string, any> = prevRaw ? JSON.parse(prevRaw) : {}
      if (!prevMap[deck.id]) {
        const sessionRaw = localStorage.getItem('flashcards-session-progress')
        let currentEntry: any = null
        if (sessionRaw) {
          const currentMap = JSON.parse(sessionRaw)
          currentEntry = currentMap?.[deck.id] ?? null
        }
        prevMap[deck.id] = currentEntry
        localStorage.setItem(prevKey, JSON.stringify(prevMap))
      }
    } catch {}
  }, [deck.id])

  /**
   * Dispatch a native click event so that the same cascade as a real user click happens.
   * @param el Target element to click
   */
  const dispatchNativeClick = (el: HTMLElement | null | undefined) => {
    if (!el) return;
    // Ignore disabled buttons
    if (el instanceof HTMLButtonElement && el.disabled) return;

    const event = new MouseEvent('click', {
      view: window,
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(event);
  };

  /**
   * Normalize strings for robust matching (lowercase + remove diacritics)
   * @param s Input string
   * @returns Normalized string
   */
  const norm = (s: string | null | undefined) =>
    (s ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '');

  /**
   * Find a button inside the study screen by keywords found in aria-label, title or textContent.
   * @param keywords Keywords to match
   * @returns First matching button or null
   */
  const findButtonByKeywords = (keywords: string[]): HTMLButtonElement | null => {
    const root = screenRef.current;
    if (!root) return null;

    const kw = keywords.map(norm);
    const candidates = Array.from(root.querySelectorAll('button')) as HTMLButtonElement[];

    for (const btn of candidates) {
      const aria = norm(btn.getAttribute('aria-label'));
      const title = norm(btn.getAttribute('title'));
      const text = norm(btn.textContent);
      if (kw.some((k) => (aria && aria.includes(k)) || (title && title.includes(k)) || (text && text.includes(k)))) {
        return btn;
      }
    }
    return null;
  };

  /**
   * Try to find the flashcard clickable element.
   * Prefers a data attribute, falls back to known class selector.
   * @returns Clickable flashcard surface or null
   */
  const findFlashcardClickable = (): HTMLElement | null => {
    const root = screenRef.current;
    if (!root) return null;
    const byData = root.querySelector('[data-action="flashcard"]') as HTMLElement | null;
    if (byData) return byData;
    const byClass = root.querySelector('.perspective-1000.cursor-pointer') as HTMLElement | null;
    return byClass;
  };

  /**
   * Handle answer selection with feedback animation and navigation.
   * @param kind Answer kind
   */
  const handleAnswer = (kind: 'juste' | 'revoir' | 'faux') => {
    setFeedbackType(kind);

    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }

    feedbackTimeoutRef.current = setTimeout(() => {
      setFeedbackType(null);
    }, 500);

    setIsAnswering(true);
    setTransitionKey((prevKey) => prevKey + 1);
    answer(kind);

    setTimeout(() => {
      setIsAnswering(false);
    }, 100);
  };

  /**
   * Reset the session after confirmation.
   */
  const handleRestart = () => {
    if (window.confirm('Voulez-vous vraiment recommencer depuis le début ?')) {
      reset();
    }
  };

  /**
   * Navigate to settings page.
   */
  const handleSettings = () => {
    navigate('/settings');
  };

  // Exit confirmation modal removed: exiting now always saves automatically

  /**
   * Save progress and return to home
   */
  const handleSaveAndExit = () => {
    // Save session progress with current position
    saveSessionProgress(deck.id, currentIndex, results, deck.cards.length);
    
    // Mettre à jour la progression globale (fallback d'accueil) avec l'avancement de la DERNIÈRE session
    // Objectif: si le set avait été complété auparavant (100%), mais que l'utilisateur fait une nouvelle session
    // partielle, le badge doit refléter cette dernière session (et ne pas rester bloqué à 100%).
    try {
  // Utiliser le nombre de réponses données pour refléter l'avancement réel
  const answeredCount = results.filter(r => r !== undefined && r !== null).length
  const total = deck.cards.length
  const viewed = Math.min(answeredCount, total)
      const rawProgress = localStorage.getItem('flashcards-progress')
      let arr: Array<{ deckId: string; viewed: number; total: number }> = rawProgress ? JSON.parse(rawProgress) : []
      if (!Array.isArray(arr)) arr = []
      const entry = { deckId: deck.id, viewed, total }
      const idx = arr.findIndex((p) => p.deckId === deck.id)
      if (idx >= 0) arr[idx] = entry
      else arr.push(entry)
      localStorage.setItem('flashcards-progress', JSON.stringify(arr))
      // Notifier l'accueil pour un rafraîchissement immédiat des badges
      window.dispatchEvent(new Event('flashcards-updated'))
    } catch (e) {
      console.error('Erreur lors de la mise à jour de la progression globale (dernière session):', e)
    }
    
    toast.success('Progression sauvegardée avec succès');
    
    // Use setTimeout to ensure save completes before navigation
    setTimeout(() => {
      navigate('/accueil');
    }, 100);
  };

  /**
   * Calculate current progress percentage for display
   */
  const calculateProgressPercentage = useCallback(() => {
    const answeredCount = results.filter(r => r !== undefined && r !== null).length;
    const totalCards = deck.cards.length;
    return totalCards > 0 ? Math.round((answeredCount / totalCards) * 100) : 0;
  }, [results, deck.cards.length]);

  // Cleanup feedback timeout on unmount
  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }
    };
  }, []);

  /**
   * Keyboard shortcuts - only active on the study screen.
   * Each shortcut dispatches a native click on the same target button
   * to ensure exactly the same event cascade as a user click.
   */
  useEffect(() => {
    // Marquer la session d'étude active pour empêcher les sauvegardes intempestives sur l'accueil
    try {
      sessionStorage.setItem('flashcards-active-study', deck.id)
    } catch {}

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      const editableTags = ['input', 'textarea', 'select'];
      return editableTags.includes(tag) || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!screenRef.current) return; // Only when this screen is mounted
      if (isEditableTarget(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key) {
        case ' ':
        case 'Spacebar': {
          e.preventDefault(); // Avoid page scroll
          const el = findFlashcardClickable();
          if (el) dispatchNativeClick(el);
          break;
        }
        case 'ArrowDown': {
          e.preventDefault();
          const btn = findButtonByKeywords(['faux', 'wrong', 'incorrect']) || null;
          if (btn) dispatchNativeClick(btn);
          else handleAnswer('faux');
          break;
        }
        case 'ArrowUp': {
          e.preventDefault();
          const btn = findButtonByKeywords(['juste', 'correct', 'right']) || null;
          if (btn) dispatchNativeClick(btn);
          else handleAnswer('juste');
          break;
        }
        case 'r':
        case 'R': {
          const btn = findButtonByKeywords(['à revoir', 'a revoir', 'revoir', 'review']) || null;
          if (btn) dispatchNativeClick(btn);
          else handleAnswer('revoir');
          break;
        }
        case 'ArrowLeft': {
          e.preventDefault();
          const btn = findButtonByKeywords(['précédent', 'precedent', 'previous', 'prev']) || null;
          if (btn) dispatchNativeClick(btn);
          else prev();
          break;
        }
        case 'ArrowRight': {
          e.preventDefault();
          const btn = findButtonByKeywords(['suivant', 'next']) || null;
          if (btn) dispatchNativeClick(btn);
          else next();
          break;
        }
        case 's':
        case 'S': {
          const btn = findButtonByKeywords(['recommencer', 'restart', 'reset']) || null;
          if (btn) dispatchNativeClick(btn);
          else handleRestart();
          break;
        }
        case 'p':
        case 'P': {
          const btn = settingsBtnRef.current || findButtonByKeywords(['paramètres', 'parametres', 'settings']);
          if (btn) dispatchNativeClick(btn);
          else handleSettings();
          break;
        }
        case 'Escape': {
          // Quit functionality removed - no action
          break;
        }
        case '?': {
          setShowHelp((prev) => !prev);
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      try {
        sessionStorage.removeItem('flashcards-active-study')
      } catch {}
    };
  }, [answer, next, prev, deck.id, reset, handleRestart, handleSettings]);

  return (
    <div
      ref={screenRef}
      className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 flex flex-col items-center justify-center p-4"
    >
      {/* Feedback Overlay */}
      <FeedbackOverlay isVisible={feedbackType !== null} answerKind={feedbackType} />

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-800">Raccourcis clavier</h3>
              <button
                onClick={() => setShowHelp(false)}
                className="text-gray-500 hover:text-gray-700 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Retourner la carte</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">Espace</kbd>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Réponse "Juste"</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">↑</kbd>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Réponse "Faux"</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">↓</kbd>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Réponse "À revoir"</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">R</kbd>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Carte précédente</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">←</kbd>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Carte suivante</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">→</kbd>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Recommencer</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">S</kbd>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">Paramètres</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">P</kbd>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-gray-600">Quitter</span>
                <kbd className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">Échap</kbd>
              </div>
            </div>

            <div className="mt-4 text-xs text-gray-500 text-center">
              Appuyez sur <kbd className="bg-gray-100 px-1 py-0.5 rounded font-mono">?</kbd> pour afficher/masquer cette aide
            </div>
          </div>
        </div>
      )}

      {/* Main container */}
      <div className="max-w-4xl w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Flashcards</h1>
          <p className="text-gray-600">Révisez vos connaissances</p>
        </div>

        {/* Mode Selector */}
        <div className="flex justify-center">
          <ModeSelector />
        </div>

        {/* Progress */}
        <div className="flex justify-center">
          <StudyProgress />
        </div>

        {/* Flashcard */}
        <div className="flex justify-center">
          {current ? (
            <Flashcard
              key={`${current.id}-${currentIndex}-${transitionKey}`}
              card={current}
              isAnswering={isAnswering}
            />
          ) : (
            <div className="w-96 h-64 bg-white rounded-xl shadow-lg flex items-center justify-center">
              <p className="text-gray-500">Aucune carte disponible</p>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center space-y-6">
          <AnswerButtons onAnswer={handleAnswer} />
          <NavButtons onRestart={handleRestart} />
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center space-x-4 mt-8">
          <button
            ref={settingsBtnRef}
            onClick={handleSettings}
            className="flex items-center px-6 py-2 bg-transparent border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300 transition-colors"
          >
            <Settings className="w-4 h-4 mr-2" />
            Paramètres
          </button>
          <button
            onClick={handleSaveAndExit}
            className="px-6 py-2 bg-transparent border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300 transition-colors"
          >
            Retour à l'accueil
          </button>
        </div>
      </div>

      {/* Help Floating Button - top-right */}
      <div className="fixed top-6 right-6 z-[90]">
        <button
          onClick={() => setShowHelp(true)}
          className="flex items-center justify-center w-8 h-8 bg-blue-600 text-white rounded-full shadow-2xl hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-400 focus:ring-offset-2 transition-all duration-200 hover:scale-110 active:scale-95"
          title="Aide raccourcis clavier (?)"
          aria-label="Afficher l'aide des raccourcis clavier"
        >
          <HelpCircle className="w-4 h-4" />
          <span className="sr-only">Aide</span>
        </button>
      </div>

    </div>
  );
}
