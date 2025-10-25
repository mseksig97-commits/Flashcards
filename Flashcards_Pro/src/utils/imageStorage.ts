/**
 * imageStorage - IndexedDB-based storage for flashcard images
 * Stores images as blobs (binary) instead of DataURL strings, allowing much larger storage
 * and better quality. Returns stable URLs (blob:// or data:) for rendering.
 * 
 * Key benefits:
 * - IndexedDB has much higher storage quota (~50MB-100MB+) vs localStorage (~5MB)
 * - Stores original quality images without severe compression
 * - Automatic cleanup of unused images
 * - Falls back to in-memory cache if IndexedDB unavailable
 */

const DB_NAME = 'flashcards-images'
const DB_VERSION = 1
const STORE_NAME = 'images'

interface ImageRecord {
  id: string
  blob: Blob
  mimeType: string
  createdAt: number
}

let dbInstance: IDBDatabase | null = null
const memoryCache = new Map<string, string>() // Fallback for browsers without IndexedDB

/**
 * Initialize IndexedDB connection
 */
async function getDB(): Promise<IDBDatabase> {
  if (dbInstance) return dbInstance

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      dbInstance = request.result
      resolve(dbInstance)
    }

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt', { unique: false })
      }
    }
  })
}

/** Open a readonly cursor over the image store (internal helper) */
async function openStore(mode: IDBTransactionMode = 'readonly'): Promise<{ db: IDBDatabase; tx: IDBTransaction; store: IDBObjectStore }> {
  const db = await getDB()
  const tx = db.transaction([STORE_NAME], mode)
  const store = tx.objectStore(STORE_NAME)
  return { db, tx, store }
}

/**
 * Generate a unique ID for an image
 */
function generateImageId(): string {
  return `img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Convert a File to a Blob with optional resizing for quality control
 * Resizes to reasonable dimensions while maintaining good quality
 */
async function fileToBlob(file: File, maxWidth = 2048, maxHeight = 2048): Promise<Blob> {
  // If it's already a reasonable size, use as-is
  if (file.size < 500 * 1024) { // Less than 500KB
    return file
  }

  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)

      let targetW = img.naturalWidth
      let targetH = img.naturalHeight

      // Only resize if larger than max dimensions
      if (targetW > maxWidth || targetH > maxHeight) {
        const ratio = Math.min(maxWidth / targetW, maxHeight / targetH)
        targetW = Math.round(targetW * ratio)
        targetH = Math.round(targetH * ratio)
      }

      const canvas = document.createElement('canvas')
      canvas.width = targetW
      canvas.height = targetH
      const ctx = canvas.getContext('2d')

      if (!ctx) {
        resolve(file)
        return
      }

      ctx.drawImage(img, 0, 0, targetW, targetH)

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob)
          } else {
            resolve(file)
          }
        },
        'image/jpeg',
        0.92 // High quality
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image'))
    }

    img.src = url
  })
}

/**
 * Store an image file in IndexedDB and return a reference ID
 * The ID can later be used to retrieve the image URL
 */
export async function storeImage(file: File): Promise<string> {
  const id = generateImageId()

  try {
    const blob = await fileToBlob(file)
    const db = await getDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite')
      const store = transaction.objectStore(STORE_NAME)

      const record: ImageRecord = {
        id,
        blob,
        mimeType: blob.type || 'image/jpeg',
        createdAt: Date.now(),
      }

      const request = store.put(record)

      request.onsuccess = () => resolve(id)
      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    // Fallback: convert to DataURL and store in memory
    console.warn('IndexedDB unavailable, using memory fallback', error)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    memoryCache.set(id, dataUrl)
    return id
  }
}

/**
 * Retrieve an image URL by ID
 * Returns a blob URL for IndexedDB storage or data URL for memory fallback
 */
export async function getImageUrl(id: string): Promise<string | null> {
  // Check if it's already a full URL or data URL
  if (id.startsWith('http://') || id.startsWith('https://') || id.startsWith('data:') || id.startsWith('blob:')) {
    return id
  }

  // Check memory cache first
  if (memoryCache.has(id)) {
    return memoryCache.get(id) || null
  }

  try {
    const db = await getDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.get(id)

      request.onsuccess = () => {
        const record = request.result as ImageRecord | undefined
        if (record) {
          const url = URL.createObjectURL(record.blob)
          resolve(url)
        } else {
          resolve(null)
        }
      }

      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    console.warn('Failed to retrieve image from IndexedDB', error)
    return null
  }
}

/**
 * Delete an image from storage
 */
export async function deleteImage(id: string): Promise<void> {
  // Remove from memory cache
  memoryCache.delete(id)

  // If it's a URL, nothing to delete
  if (id.startsWith('http://') || id.startsWith('https://') || id.startsWith('data:') || id.startsWith('blob:')) {
    return
  }

  try {
    const db = await getDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.delete(id)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    console.warn('Failed to delete image from IndexedDB', error)
  }
}

/**
 * Get storage statistics
 */
export async function getStorageStats(): Promise<{ count: number; estimatedSize?: number }> {
  try {
    const db = await getDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.count()

      request.onsuccess = () => {
        resolve({
          count: request.result,
          estimatedSize: undefined, // Could be enhanced to calculate actual size
        })
      }

      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    return { count: memoryCache.size }
  }
}

/**
 * Clear all stored images (useful for cleanup)
 */
export async function clearAllImages(): Promise<void> {
  memoryCache.clear()

  try {
    const db = await getDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.clear()

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    console.warn('Failed to clear IndexedDB', error)
  }
}

/**
 * Import an existing data URL into IndexedDB storage and return new ID
 * Useful for migrating from old localStorage-based storage
 */
export async function importDataUrl(dataUrl: string): Promise<string> {
  // If it's already a stored ID, return as-is
  if (!dataUrl.startsWith('data:')) {
    return dataUrl
  }

  try {
    // Convert data URL to blob
    const response = await fetch(dataUrl)
    const blob = await response.blob()

    const id = generateImageId()
    const db = await getDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite')
      const store = transaction.objectStore(STORE_NAME)

      const record: ImageRecord = {
        id,
        blob,
        mimeType: blob.type || 'image/jpeg',
        createdAt: Date.now(),
      }

      const request = store.put(record)

      request.onsuccess = () => resolve(id)
      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    console.warn('Failed to import data URL to IndexedDB', error)
    // If import fails, return original data URL
    return dataUrl
  }
}

/**
 * listAllImageIds - enumerate all stored image IDs.
 */
export async function listAllImageIds(): Promise<string[]> {
  // Memory fallback
  if (!('indexedDB' in globalThis)) {
    return Array.from(memoryCache.keys())
  }
  try {
    const { store } = await openStore('readonly')
    return await new Promise((resolve, reject) => {
      const ids: string[] = []
      const req = store.openCursor()
      req.onsuccess = () => {
        const cursor = req.result as IDBCursorWithValue | null
        if (cursor) {
          ids.push(cursor.primaryKey as string)
          cursor.continue()
        } else {
          resolve(ids)
        }
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

/**
 * Extract all referenced image IDs from stored decks/pending cards in localStorage.
 * Only values starting with 'img-' are considered IDs.
 */
export function getAllReferencedImageIds(): Set<string> {
  const ids = new Set<string>()
  const pushIfId = (val: any) => {
    if (typeof val === 'string' && val.startsWith('img-')) ids.add(val)
  }

  try {
    const one = localStorage.getItem('flashcards-deck')
    if (one) {
      const deck = JSON.parse(one)
      if (deck?.cards) {
        for (const c of deck.cards) {
          pushIfId(c?.questionImage)
          pushIfId(c?.answerImage)
        }
      }
    }
  } catch {}

  try {
    const listRaw = localStorage.getItem('flashcards-decks')
    const decks = listRaw ? JSON.parse(listRaw) : []
    if (Array.isArray(decks)) {
      for (const d of decks) {
        if (d?.cards) {
          for (const c of d.cards) {
            pushIfId(c?.questionImage)
            pushIfId(c?.answerImage)
          }
        }
      }
    }
  } catch {}

  try {
    const pendingRaw = localStorage.getItem('flashcards-pending')
    const pending = pendingRaw ? JSON.parse(pendingRaw) : []
    if (Array.isArray(pending)) {
      for (const c of pending) {
        pushIfId(c?.questionImage)
        pushIfId(c?.answerImage)
      }
    }
  } catch {}

  return ids
}

/**
 * cleanupOrphanImages - delete images not referenced by any deck/pending card.
 * Returns counts of deleted/kept images.
 */
export async function cleanupOrphanImages(): Promise<{ deleted: number; kept: number; orphans: string[] }> {
  const referenced = getAllReferencedImageIds()
  const all = await listAllImageIds()
  const orphans = all.filter((id) => !referenced.has(id))
  for (const id of orphans) {
    await deleteImage(id)
  }
  return { deleted: orphans.length, kept: all.length - orphans.length, orphans }
}

/**
 * blobToDataUrl - convert a Blob to a data URL.
 */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

/**
 * exportImages - export images as an id->dataURL map. If ids omitted, export all.
 */
export async function exportImages(ids?: string[]): Promise<Record<string, string>> {
  const result: Record<string, string> = {}
  const target = ids && ids.length ? ids : await listAllImageIds()

  // Memory cache only
  if (!('indexedDB' in globalThis)) {
    for (const id of target) {
      const url = memoryCache.get(id)
      if (url) result[id] = url
    }
    return result
  }

  try {
    const { store } = await openStore('readonly')
    await Promise.all(target.map(async (id) => {
      const blob: Blob | null = await new Promise((resolve) => {
        const req = store.get(id)
        req.onsuccess = () => {
          const rec = req.result as ImageRecord | undefined
          resolve(rec ? rec.blob : null)
        }
        req.onerror = () => resolve(null)
      })
      if (blob) {
        const dataUrl = await blobToDataUrl(blob)
        result[id] = dataUrl
      }
    }))
  } catch {
    // ignore
  }
  return result
}

/**
 * importImages - import an id->dataURL (or URL) map. By default, preserves IDs when possible.
 * Returns number of imported and a remapping table (old->new when not preserved).
 */
export async function importImages(map: Record<string, string>, options?: { preserveIds?: boolean }): Promise<{ imported: number; remapped: Record<string, string> }> {
  const preserve = options?.preserveIds !== false
  const remapped: Record<string, string> = {}
  let imported = 0

  const putWithId = async (id: string, blob: Blob) => {
    try {
      const { store } = await openStore('readwrite')
      await new Promise<void>((resolve, reject) => {
        const rec: ImageRecord = { id, blob, mimeType: blob.type || 'image/jpeg', createdAt: Date.now() }
        const req = store.put(rec)
        req.onsuccess = () => resolve()
        req.onerror = () => reject(req.error)
      })
      return id
    } catch {
      return id
    }
  }

  for (const [id, url] of Object.entries(map)) {
    try {
      let dataUrl = url
      if (!dataUrl.startsWith('data:')) {
        // Fetch and convert to data URL for consistency
        const resp = await fetch(dataUrl)
        const blob = await resp.blob()
        dataUrl = await blobToDataUrl(blob)
      }
      // Turn data URL back into blob for storage
      const resp2 = await fetch(dataUrl)
      const blob2 = await resp2.blob()

      if (!('indexedDB' in globalThis)) {
        // Memory fallback
        const newId = preserve ? id : generateImageId()
        memoryCache.set(newId, dataUrl)
        if (newId !== id) remapped[id] = newId
        imported++
        continue
      }

      const newId = preserve ? id : generateImageId()
      await putWithId(newId, blob2)
      if (newId !== id) remapped[id] = newId
      imported++
    } catch {
      // Skip invalid entries
    }
  }

  return { imported, remapped }
}
