import i18n from '../i18n'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** Importes siempre en dólares (las empresas trabajan en EE. UU.) */
export const money = (value: number | null | undefined) => usd.format(Number(value ?? 0))

/**
 * Fecha YYYY-MM-DD → formato del idioma, siempre con dos dígitos:
 * en (EE. UU.) MM/DD/YYYY · es DD/MM/YYYY. Así 12/07/2026 no se confunde con 7 de diciembre.
 */
export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  // Marcas de tiempo (con hora): se muestran en la fecha local
  const local = iso.includes('T') ? new Date(iso).toLocaleDateString('en-CA') : iso.slice(0, 10)
  const [y, m, d] = local.split('-')
  if (!y || !m || !d) return '—'
  return i18n.resolvedLanguage === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`
}

/** Hoy en la fecha local del navegador (toISOString daría mañana por la noche en EE. UU.) */
export const today = () => new Date().toLocaleDateString('en-CA')

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
