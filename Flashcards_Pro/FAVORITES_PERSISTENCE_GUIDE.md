# Guide de test: Persistance des favoris

## Problème résolu

Les favoris n'étaient pas correctement chargés depuis localStorage après rechargement de la page à cause d'une erreur de désérialisation du Set JavaScript.

## Correction appliquée

**Fichier modifié**: `src/context/FlashcardsContext.tsx`

```typescript
// AVANT (bugué):
const [favoriteCards, setFavoriteCards] = useState<Set<string>>(
  () => loadFromStorage('flashcards-favorites', new Set())
)

// APRÈS (corrigé):
const [favoriteCards, setFavoriteCards] = useState<Set<string>>(() => {
  try {
    const item = localStorage.getItem('flashcards-favorites')
    if (item) {
      const parsed = JSON.parse(item)
      // Convertir explicitement le tableau JSON en Set
      return new Set(Array.isArray(parsed) ? parsed : [])
    }
  } catch (error) {
    console.error('Error loading favorites from localStorage:', error)
  }
  return new Set()
})
```

## Tests automatiques

✅ 4 nouveaux tests ajoutés dans `src/__tests__/favorites-persistence.test.tsx`:
1. Les favoris se chargent depuis localStorage au démarrage
2. Les favoris ajoutés sont sauvegardés dans localStorage
3. Les favoris persistent après rechargement du Provider
4. La progression du deck Favoris persiste dans localStorage

✅ Tous les tests passent (24/24)

## Test manuel dans le navigateur

Le serveur dev tourne sur http://127.0.0.1:8000

### Étape 1: Créer des cartes et les marquer en favoris

1. Ouvrez http://127.0.0.1:8000
2. Allez dans **Paramètres** > **Créer une flashcard**
3. Créez 3-4 cartes avec du texte simple
4. Revenez à l'**Accueil**
5. Cliquez sur un deck pour voir les cartes
6. Cliquez sur les icônes ❤️ pour marquer 2-3 cartes en favoris
   - L'icône doit se remplir en rouge
7. **Ouvrez la console développeur** (F12) et tapez:
   ```javascript
   JSON.parse(localStorage.getItem('flashcards-favorites'))
   ```
   Vous devriez voir un tableau avec les IDs des cartes favorites

### Étape 2: Vérifier la persistance après rechargement

1. **Rechargez la page** (F5 ou Ctrl+R)
2. Retournez voir les cartes du deck
3. ✅ Les icônes ❤️ doivent être toujours remplies pour les cartes marquées
4. ✅ Le compteur du deck "Favoris" doit afficher le bon nombre

### Étape 3: Tester la progression du deck Favoris

1. À l'accueil, cliquez sur **"Réviser"** sur le deck **Favoris**
2. Répondez à quelques cartes (Juste/Faux/À revoir)
3. Cliquez sur **"Retour à l'accueil"** > **"Sauvegarder et quitter"**
4. Vérifiez le badge de progression (ex: "2/3 cartes")
5. **Rechargez la page** (F5)
6. ✅ Le badge doit afficher la même progression "2/3 cartes"

### Étape 4: Vérifier dans localStorage

Ouvrez la console développeur et exécutez:

```javascript
// Voir les favoris
console.log('Favoris:', JSON.parse(localStorage.getItem('flashcards-favorites')))

// Voir la progression du deck Favoris
const progress = JSON.parse(localStorage.getItem('flashcards-session-progress'))
console.log('Progression Favoris:', progress.favorites)
```

## Comportement attendu

### ✅ Ce qui fonctionne maintenant:
- Les favoris sont sauvegardés dans localStorage en tant que tableau JSON
- Les favoris sont rechargés correctement au démarrage de l'app
- Les favoris persistent après F5 (rechargement de page)
- Les favoris persistent après fermeture/réouverture du navigateur
- La progression du deck "Favoris" est sauvegardée et rechargée
- Le badge de progression reste correct après rechargement

### 🔧 Détails techniques:
- Stockage: `localStorage['flashcards-favorites']` → `["card-id-1", "card-id-2", ...]`
- Chargement: Le tableau JSON est converti en `Set<string>` au démarrage
- Persistance auto: Chaque toggle favori déclenche une sauvegarde via `useEffect`
- Progression: Le deck virtuel "favorites" a son propre slot de progression

## Commandes utiles

```bash
# Lancer les tests
npm run test -s

# Lancer uniquement les tests des favoris
npm run test -s -- favorites

# Lancer le serveur dev
npm run dev
```

## Résolution de problèmes

**Si les favoris ne persistent toujours pas:**

1. Vérifiez la console développeur pour des erreurs
2. Vérifiez que localStorage n'est pas désactivé dans votre navigateur
3. Vérifiez le contenu de localStorage:
   ```javascript
   console.log(localStorage.getItem('flashcards-favorites'))
   ```
4. Si le résultat est `null` ou `{}`, le problème vient d'ailleurs
5. Si le résultat est un tableau JSON valide, la sauvegarde fonctionne

**Si le deck Favoris est vide:**

1. Vérifiez que vous avez bien marqué des cartes en favoris (❤️ rempli)
2. Vérifiez dans localStorage:
   ```javascript
   const favorites = JSON.parse(localStorage.getItem('flashcards-favorites'))
   console.log('Nombre de favoris:', favorites.length)
   ```
3. Le deck Favoris agrège les cartes de TOUS les decks, assurez-vous d'avoir des cartes dans vos decks

## Notes supplémentaires

- Le deck "Favoris" est un **deck virtuel** créé dynamiquement
- Il n'est PAS sauvegardé dans `flashcards-decks`
- Il agrège les cartes de tous les decks dont l'ID est dans `flashcards-favorites`
- Sa progression est sauvegardée sous l'ID `"favorites"` dans `flashcards-session-progress`
