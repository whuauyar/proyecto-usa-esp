import i18n from '../i18n'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** Importes siempre en dólares (las empresas trabajan en EE. UU.) */
export const money = (value: number | null | undefined) => usd.format(Number(value ?? 0))

/** Fecha YYYY-MM-DD → formato local (es: 26/10/2026, en: 10/26/2026) */
export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return new Intl.DateTimeFormat(i18n.resolvedLanguage === 'en' ? 'en-US' : 'es-ES', {
    timeZone: 'UTC',
  }).format(date)
}

export const today = () => new Date().toISOString().slice(0, 10)

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
