/**
 * Fotos de fondo rotativas del hero de la página pública: las del portafolio
 * cuya categoría es Interior o Exterior (por slug o nombre, en ES o EN).
 */

interface CategoryLike {
  id: number
  slug: string
  nameEs: string
  nameEn: string
}

interface JobLike {
  photos: { id: number; url: string; largeUrl?: string; categoryId: number | null }[]
}

const HERO_CATEGORY_WORDS = new Set(['interior', 'exterior', 'interiores', 'exteriores'])

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

/** ¿La categoría es Interior o Exterior? (sin importar mayúsculas, acentos ni idioma) */
export function isHeroCategory(c: CategoryLike) {
  return [c.slug, c.nameEs, c.nameEn].some((v) => HERO_CATEGORY_WORDS.has(normalize(v ?? '')))
}

/** URLs (sin repetir, en su versión grande reducida) de las fotos públicas de categorías Interior/Exterior */
export function heroPhotoUrls(gallery: JobLike[], categories: CategoryLike[]): string[] {
  const ids = new Set(categories.filter(isHeroCategory).map((c) => c.id))
  const urls = new Set<string>()
  for (const job of gallery) {
    for (const p of job.photos) {
      // Versión grande reducida si existe; si no, el original
      if (p.categoryId !== null && ids.has(p.categoryId)) urls.add(p.largeUrl ?? p.url)
    }
  }
  return [...urls]
}

/** Índice al azar distinto de `current` (si hay más de una opción) */
export function randomIndex(length: number, current = -1, random: () => number = Math.random) {
  if (length <= 0) return -1
  if (length === 1) return 0
  if (current < 0 || current >= length) return Math.floor(random() * length)
  // Elegimos entre las otras length-1 y saltamos la actual
  const i = Math.floor(random() * (length - 1))
  return i >= current ? i + 1 : i
}
