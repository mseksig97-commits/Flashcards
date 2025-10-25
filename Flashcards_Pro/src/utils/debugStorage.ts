/**
 * Utilitaires de débogage pour identifier les sources de decks temporaires
 */

/**
 * Affiche un diagnostic complet du stockage des flashcards
 */
export function debugFlashcardsStorage(): void {
  console.group('🔍 DIAGNOSTIC STOCKAGE FLASHCARDS')
  
  try {
    // Vérifier toutes les clés de localStorage
    const allKeys = Object.keys(localStorage)
    const flashcardKeys = allKeys.filter(key => key.includes('flashcard'))
    
    console.log('📋 Clés flashcards trouvées:', flashcardKeys)
    
    // Analyser chaque clé
    flashcardKeys.forEach(key => {
      try {
        const value = localStorage.getItem(key)
        if (value) {
          const parsed = JSON.parse(value)
          console.group(`🔑 ${key}:`)
          console.log('Type:', Array.isArray(parsed) ? 'Array' : typeof parsed)
          
          if (Array.isArray(parsed)) {
            console.log('Nombre d\'éléments:', parsed.length)
            parsed.forEach((item, index) => {
              if (item && typeof item === 'object' && item.name) {
                console.log(`  ${index}: "${item.name}" (id: ${item.id})`)
                if (item.name === 'Test' || item.id.includes('default')) {
                  console.log('  ⚠️  DECK TEMPORAIRE DÉTECTÉ!')
                }
              }
            })
          } else if (parsed && typeof parsed === 'object' && parsed.name) {
            console.log('Deck:', `"${parsed.name}" (id: ${parsed.id})`)
            if (parsed.name === 'Test' || parsed.id.includes('default')) {
              console.log('⚠️  DECK TEMPORAIRE DÉTECTÉ!')
            }
          }
          console.groupEnd()
        }
      } catch (e) {
        console.log(`❌ Erreur parsing ${key}:`, e)
      }
    })
    
  } catch (error) {
    console.error('Erreur diagnostic:', error)
  }
  
  console.groupEnd()
}

/**
 * Nettoie toutes les données temporaires des flashcards
 */
export function cleanupAllTemporaryData(): void {
  console.group('🧹 NETTOYAGE COMPLET DES DONNÉES TEMPORAIRES')
  
  let removedCount = 0
  
  try {
    // Nettoyer flashcards-decks
    const decksKey = 'flashcards-decks'
    const decksData = localStorage.getItem(decksKey)
    if (decksData) {
      const decks = JSON.parse(decksData)
      if (Array.isArray(decks)) {
        const cleanedDecks = decks.filter(deck => 
          deck.id === 'favorites' || 
          (deck.name && deck.name !== 'Test' && !deck.id.includes('default'))
        )
        if (cleanedDecks.length !== decks.length) {
          localStorage.setItem(decksKey, JSON.stringify(cleanedDecks))
          removedCount += (decks.length - cleanedDecks.length)
          console.log(`✅ ${decks.length - cleanedDecks.length} deck(s) temporaire(s) supprimé(s) de ${decksKey}`)
        }
      }
    }
    
    // Nettoyer flashcards-deck (singulier)
    const deckKey = 'flashcards-deck'
    const deckData = localStorage.getItem(deckKey)
    if (deckData) {
      const deck = JSON.parse(deckData)
      if (deck && deck.name === 'Test' || deck.id.includes('default')) {
        localStorage.removeItem(deckKey)
        removedCount++
        console.log(`✅ Deck temporaire supprimé de ${deckKey}`)
      }
    }
    
    // Nettoyer d'autres clés potentielles
    const otherKeys = [
      'flashcards-current-deck',
      'flashcards-active-deck',
      'current-deck',
      'active-deck'
    ]
    
    otherKeys.forEach(key => {
      if (localStorage.getItem(key)) {
        try {
          const data = JSON.parse(localStorage.getItem(key)!)
          if (data && data.name === 'Test' || data.id.includes('default')) {
            localStorage.removeItem(key)
            removedCount++
            console.log(`✅ Deck temporaire supprimé de ${key}`)
          }
        } catch (e) {
          // Ignorer les erreurs de parsing
        }
      }
    })
    
    // Déclencher la synchronisation
    window.dispatchEvent(new Event('flashcards-updated'))
    window.dispatchEvent(new Event('storage'))
    
    console.log(`🎉 Nettoyage terminé: ${removedCount} élément(s) temporaire(s) supprimé(s)`)
    
  } catch (error) {
    console.error('❌ Erreur lors du nettoyage:', error)
  }
  
  console.groupEnd()
  return removedCount
}

/**
 * Vérifie si des decks temporaires sont présents
 */
export function hasTemporaryDecks(): boolean {
  try {
    // Vérifier flashcards-decks
    const decksData = localStorage.getItem('flashcards-decks')
    if (decksData) {
      const decks = JSON.parse(decksData)
      if (Array.isArray(decks)) {
        return decks.some(deck => 
          deck.name === 'Test' || deck.id.includes('default')
        )
      }
    }
    
    // Vérifier flashcards-deck
    const deckData = localStorage.getItem('flashcards-deck')
    if (deckData) {
      const deck = JSON.parse(deckData)
      return deck && (deck.name === 'Test' || deck.id.includes('default'))
    }
    
    return false
  } catch {
    return false
  }
}