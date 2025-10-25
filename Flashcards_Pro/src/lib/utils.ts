import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Convert an image File to a compressed DataURL suitable for storing in localStorage.
 * This resizes the image to fit within maxWidth/maxHeight and encodes as JPEG with decreasing
 * quality until under maxKB (soft limit). Falls back to original data URL on error.
 */
export async function fileToDataUrlCompressed(
  file: File,
  opts: { maxWidth?: number; maxHeight?: number; quality?: number; maxKB?: number } = {}
): Promise<string> {
  const { maxWidth = 1024, maxHeight = 1024, quality = 0.8, maxKB = 200 } = opts

  // Read original data URL
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })

  try {
    // Create image element
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = reject
      i.src = original
    })

    let targetW = img.naturalWidth
    let targetH = img.naturalHeight
    if (targetW > maxWidth || targetH > maxHeight) {
      const ratio = Math.min(maxWidth / targetW, maxHeight / targetH)
      targetW = Math.round(targetW * ratio)
      targetH = Math.round(targetH * ratio)
    }

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return original
    ctx.drawImage(img, 0, 0, targetW, targetH)

    let q = quality
    let out = canvas.toDataURL('image/jpeg', q)

    const approxKB = (s: string) => Math.ceil(((s.length - s.indexOf(',') - 1) * 3) / 4 / 1024)

    let sizeKB = approxKB(out)
    while (sizeKB > maxKB && q > 0.35) {
      q = Math.max(0.35, q * 0.8)
      out = canvas.toDataURL('image/jpeg', q)
      sizeKB = approxKB(out)
    }

    return out
  } catch (e) {
    // On any error, fall back to original (uncompressed) data url
    return original
  }
}
