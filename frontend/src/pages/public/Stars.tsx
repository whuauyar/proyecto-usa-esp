import { useTranslation } from 'react-i18next'
import type { RatingSummary } from '../../lib/types'

/** Estrellas de solo lectura, con relleno parcial (4.5 → cuatro y media) */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)))
        return (
          <span key={n} className="relative inline-block" style={{ width: size, height: size }}>
            <StarIcon size={size} className="absolute inset-0 text-slate-300" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <StarIcon size={size} className="text-amber-400" />
            </span>
          </span>
        )
      })}
    </span>
  )
}

export function StarIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} fill="currentColor" className={className}>
      <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
    </svg>
  )
}

/** "★★★★½ 4.5 (2)" o "Sin calificaciones aún" */
export function RatingLine({ rating, size = 14, light = false }: { rating: RatingSummary; size?: number; light?: boolean }) {
  const { t } = useTranslation()
  const muted = light ? 'text-white/75' : 'text-slate-500'
  if (rating.count === 0) {
    return <span className={`text-xs ${muted}`}>{t('public.portfolio.noRatings')}</span>
  }
  return (
    <span
      className="inline-flex items-center gap-1.5"
      aria-label={t('public.portfolio.ratingAria', { average: rating.average, count: rating.count })}
    >
      <Stars value={rating.average} size={size} />
      <span className={`text-xs font-medium ${light ? 'text-white' : 'text-slate-700'}`}>{rating.average.toFixed(1)}</span>
      <span className={`text-xs ${muted}`}>({rating.count})</span>
    </span>
  )
}
