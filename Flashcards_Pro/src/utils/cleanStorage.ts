/**
 * Utilitaire pour nettoyer complètement le stockage local
 */

export const cleanupAllStorage = () => {
  try {
    // Supprimer tous les decks du stockage
    const storedDecks = localStorage.getItem('flashcards-decks');
    if (storedDecks) {
      const decks = JSON.parse(storedDecks);
      const cleanedDecks = decks.filter((deck: any) => deck.id !== 'favorites');
      localStorage.setItem('flashcards-decks', JSON.stringify(cleanedDecks));
    }

    // Supprimer les résultats des sessions précédentes
    localStorage.removeItem('flashcards-results');
    
    // Supprimer les cartes favorites
    localStorage.removeItem('flashcards-favorites');
    
    // Supprimer l'état de la session
    localStorage.removeItem('flashcards-session');
    
    // Supprimer les progrès enregistrés
    localStorage.removeItem('flashcards-progress');

    // Déclencher l'événement de mise à jour
    window.dispatchEvent(new Event('flashcards-updated'));
    console.log('Storage nettoyé avec succès');
  } catch (error) {
    console.error('Erreur lors du nettoyage du stockage:', error);
  }
};