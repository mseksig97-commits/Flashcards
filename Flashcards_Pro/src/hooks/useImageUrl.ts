/**
 * useImageUrl - Hook to load image URLs from IndexedDB storage
 * Handles the async loading of blob URLs from stored image IDs
 */

import { useEffect, useState } from 'react'
import { getImageUrl } from '../utils/imageStorage'

/**
 * Load a single image URL from storage
 */
export function useImageUrl(imageId: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true

    async function load() {
      if (!imageId) {
        setUrl(null)
        return
      }

      const loadedUrl = await getImageUrl(imageId)
      if (mounted) {
        setUrl(loadedUrl)
      }
    }

    load()

    return () => {
      mounted = false
    }
  }, [imageId])

  return url
}

/**
 * Load multiple image URLs from storage
 */
export function useImageUrls(imageIds: (string | undefined)[]): (string | null)[] {
  const [urls, setUrls] = useState<(string | null)[]>([])

  useEffect(() => {
    let mounted = true

    async function load() {
      const loadedUrls = await Promise.all(
        imageIds.map(async (id) => {
          if (!id) return null
          return getImageUrl(id)
        })
      )

      if (mounted) {
        setUrls(loadedUrls)
      }
    }

    load()

    return () => {
      mounted = false
    }
  }, [imageIds.join(',')])

  return urls
}
