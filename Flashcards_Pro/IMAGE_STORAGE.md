# Stockage des Images - IndexedDB

## Vue d'ensemble

L'application utilise **IndexedDB** pour stocker les images des flashcards au lieu de `localStorage`. Cela permet de :

- ✅ Stocker des images en **haute qualité** sans compression excessive
- ✅ Supporter un **grand nombre d'images** (50-100 MB+ au lieu de 5 MB)
- ✅ Éviter l'erreur "quota exceeded" de localStorage
- ✅ Maintenir de **meilleures performances** avec des images volumineuses

## Architecture

### Fichiers principaux

1. **`src/utils/imageStorage.ts`** - API de stockage IndexedDB
   - `storeImage(file)` - Stocke une image et retourne un ID
   - `getImageUrl(id)` - Récupère l'URL blob d'une image stockée
   - `deleteImage(id)` - Supprime une image
   - `getStorageStats()` - Statistiques de stockage
   - `clearAllImages()` - Nettoyage complet

2. **`src/hooks/useImageUrl.ts`** - Hook React pour charger les images
   - `useImageUrl(imageId)` - Charge une image unique
   - `useImageUrls(imageIds)` - Charge plusieurs images

3. **`src/components/settings/ImageStorageInfo.tsx`** - UI des statistiques

## Comment ça fonctionne

### 1. Upload d'image

Quand l'utilisateur sélectionne une image :

```typescript
const imageId = await storeImage(file)
// imageId = "img-1234567890-abc123"
```

L'image est :
- Redimensionnée si > 2048px (pour éviter des fichiers énormes)
- Stockée comme blob JPEG qualité 0.92
- Assignée un ID unique

### 2. Affichage d'image

Dans les composants React :

```typescript
const imageUrl = useImageUrl(card.questionImage)
// imageUrl = "blob:http://localhost:8000/abc-def-ghi"
```

Le hook :
- Charge l'image depuis IndexedDB de manière asynchrone
- Crée une blob URL
- Gère le nettoyage automatique

### 3. Stockage dans les flashcards

Les flashcards stockent maintenant des **IDs d'image** au lieu de data URLs :

```typescript
// Ancien (localStorage)
{
  questionImage: "data:image/jpeg;base64,/9j/4AAQSkZJRg..." // Très long
}

// Nouveau (IndexedDB)
{
  questionImage: "img-1234567890-abc123" // ID court
}
```

## Migration automatique

Le système supporte automatiquement les anciennes data URLs :
- `getImageUrl()` détecte si c'est une URL complète ou un ID
- Les anciennes flashcards fonctionnent sans modification
- `importDataUrl()` permet de migrer vers IndexedDB si nécessaire

## Limites et quotas

### IndexedDB
- **Quota typique** : 50-100 MB (peut aller jusqu'à plusieurs GB selon le navigateur)
- **Calcul** : Environ ~200-500 images haute qualité
- **Persistance** : Survit aux rechargements et fermetures de navigateur

### Compression appliquée
- Images > 2048px → redimensionnées
- Format : JPEG qualité 0.92
- Images < 500 KB → conservées telles quelles

## Gestion du stockage

### Via l'UI

Dans Paramètres, un panneau affiche :
- Nombre d'images stockées
- Bouton "Nettoyer" pour tout supprimer

### Via la console

```javascript
// Voir les stats
await import('./src/utils/imageStorage').then(m => m.getStorageStats())

// Tout supprimer
await import('./src/utils/imageStorage').then(m => m.clearAllImages())
```

## Fallback

Si IndexedDB n'est pas disponible (navigateurs très anciens) :
- Utilise un cache mémoire temporaire
- Convertit en data URL
- Fonctionne pendant la session uniquement

## Performance

- ⚡ Chargement initial async (quelques ms)
- ⚡ Pas de parsing JSON lourd
- ⚡ Blob URLs sont très rapides à rendre
- ⚡ Pas de limite de taille localStorage

## Compatibilité

- ✅ Chrome, Edge, Firefox, Safari (desktop & mobile)
- ✅ Tous les navigateurs modernes (2015+)
- ⚠️ IE11 : support partiel (fallback mémoire)

## Développement

### Tests

Les tests utilisent des polyfills IndexedDB :
```bash
npm test
```

### Debug

Voir le contenu IndexedDB :
1. DevTools → Application/Stockage
2. IndexedDB → flashcards-images → images

## Notes importantes

1. **IDs sont stables** : Une fois assigné, l'ID ne change jamais
2. **Cleanup manuel** : Les images ne sont pas supprimées automatiquement (à implémenter si besoin)
3. **Offline-first** : Fonctionne complètement hors ligne
4. **Pas de backend requis** : Tout est côté client
