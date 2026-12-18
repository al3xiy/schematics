import { DEFAULT_STYLE_PALETTE, type CustomStyleData } from "./defaults"

function toHex(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, "0")
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function luminance(r: number, g: number, b: number) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function saturation(r: number, g: number, b: number) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

interface Bucket {
  r: number
  g: number
  b: number
  count: number
}

/**
 * Extracts a simple, deterministic palette from an uploaded image by sampling
 * pixels on a canvas and clustering them into coarse colour buckets.
 */
export async function extractPaletteFromFile(file: File) {
  if (!file.type.startsWith("image/")) return DEFAULT_STYLE_PALETTE
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement("canvas")
    const size = 64
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext("2d")
    if (!ctx) return DEFAULT_STYLE_PALETTE
    ctx.drawImage(bitmap, 0, 0, size, size)
    bitmap.close()
    const data = ctx.getImageData(0, 0, size, size).data
    const buckets = new Map<string, Bucket>()
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]
      if (a < 128) continue
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const key = `${Math.round(r / 24)}:${Math.round(g / 24)}:${Math.round(b / 24)}`
      const existing = buckets.get(key)
      if (existing) {
        existing.r += r
        existing.g += g
        existing.b += b
        existing.count += 1
      } else {
        buckets.set(key, { r, g, b, count: 1 })
      }
    }
    const colors = [...buckets.values()]
      .map((bucket) => ({
        r: bucket.r / bucket.count,
        g: bucket.g / bucket.count,
        b: bucket.b / bucket.count,
        count: bucket.count,
      }))
      .sort((a, b) => b.count - a.count)
    if (colors.length === 0) return DEFAULT_STYLE_PALETTE

    const sortedByLight = [...colors].sort(
      (a, b) => luminance(a.r, a.g, a.b) - luminance(b.r, b.g, b.b),
    )
    const darkest = sortedByLight[0]
    const lightest = sortedByLight[sortedByLight.length - 1]
    const surface =
      sortedByLight.length > 1 ? sortedByLight[Math.min(2, sortedByLight.length - 1)] : darkest
    const accent =
      colors.find((color) => saturation(color.r, color.g, color.b) > 0.35) ??
      colors[sortedByLight.length - 1]
    const mid =
      sortedByLight[Math.floor(sortedByLight.length / 2)] ?? accent
    return {
      background: rgbToHex(darkest.r, darkest.g, darkest.b),
      surface: rgbToHex(surface.r, surface.g, surface.b),
      ink: rgbToHex(lightest.r, lightest.g, lightest.b),
      accent: rgbToHex(accent.r, accent.g, accent.b),
      node: rgbToHex(accent.r, accent.g, accent.b),
      edge: rgbToHex(mid.r, mid.g, mid.b),
    }
  } catch {
    return DEFAULT_STYLE_PALETTE
  }
}

export function styleToJson(style: CustomStyleData) {
  return JSON.stringify(style)
}
