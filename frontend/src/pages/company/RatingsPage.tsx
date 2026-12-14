import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Company, Rating, RatingStatus } from '../../lib/types'
import { useAuth } from '../../auth/AuthContext'
import PageHeader from '../../components/PageHeader'
import { Stars } from '../public/Stars'

const COLORS: Record<RatingStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  hidden: 'bg-slate-200 text-slate-600',
}

/**
 * Moderación de calificaciones: aprobar, ocultar (con motivo) o eliminar.
 * Las estrellas y el comentario del visitante no se pueden editar.
 */
export default function RatingsPage() {
  const { t, i18n } = useTranslation()
  const { company, refresh } = useAuth()
  const [ratings, setRatings] = useState<Rating[]>([])
  const [status, setStatus] = useState<RatingStatus | ''>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hiding, setHiding] = useState<number | null>(null)
  const [reason, setReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRatings(await api<Rating[]>(`/ratings${status ? `?status=${status}` : ''}`))
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => {
    load()
  }, [load])

  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
      setHiding(null)
      setReason('')
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const approve = (r: Rating) => act(() => api(`/ratings/${r.id}/approve`, { method: 'POST' }))
  const hide = (r: Rating) => act(() => api(`/ratings/${r.id}/hide`, { method: 'POST', body: { reason } }))
  const remove = (r: Rating) => {
    if (!confirm(t('ratings.confirmDelete'))) return
    act(() => api(`/ratings/${r.id}`, { method: 'DELETE' }))
  }

  async function toggleAuto(value: boolean) {
    try {
      await api<Company>('/company/settings', { method: 'PATCH', body: { autoApproveRatings: value } })
      await refresh()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const dateFmt = new Intl.DateTimeFormat(i18n.resolvedLanguage === 'en' ? 'en-US' : 'es-ES', { dateStyle: 'medium' })
  const filters: (RatingStatus | '')[] = ['pending', 'approved', 'hidden', '']

  return (
    <div>
      <PageHeader title={t('ratings.title')} subtitle={t('ratings.subtitle')} />

      <section className="card mb-5 p-4">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1"
            checked={!!company?.autoApproveRatings}
            onChange={(e) => toggleAuto(e.target.checked)}
          />
          <span>
            <span className="font-medium text-slate-800">{t('ratings.autoApprove')}</span>
            <span className="block text-sm text-slate-500">{t('ratings.autoApproveHelp')}</span>
          </span>
        </label>
      </section>

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f || 'all'}
            type="button"
            onClick={() => setStatus(f)}
            className={`rounded-full px-3 py-1 text-sm font-medium ${status === f ? 'bg-brand text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
          >
            {f ? t(`ratings.status.${f}`) : t('contacts.all')}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? (
        <p className="text-slate-500">{t('common.loading')}</p>
      ) : ratings.length === 0 ? (
        <p className="card p-8 text-center text-slate-500">{t('ratings.empty')}</p>
      ) : (
        <ul className="space-y-3">
          {ratings.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={r.stars} size={18} />
                    <span className="text-sm font-medium text-slate-700">{r.stars}/5</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${COLORS[r.status]}`}>{t(`ratings.status.${r.status}`)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {r.job?.name ?? `#${r.jobId}`} · {r.authorName || t('ratings.anonymous')} · {dateFmt.format(new Date(r.createdAt))}
                  </p>
                  {/* Texto del visitante tal cual: no se edita */}
                  {r.comment ? (
                    <p className="mt-2 whitespace-pre-wrap break-words text-slate-800">{r.comment}</p>
                  ) : (
                    <p className="mt-2 text-sm italic text-slate-400">{t('ratings.noComment')}</p>
                  )}
                  {r.status === 'hidden' && r.moderationReason && (
                    <p className="mt-2 text-xs text-slate-500">
                      {t('ratings.reason')}: {r.moderationReason}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {r.status !== 'approved' && (
                    <button type="button" className="btn-primary px-3 py-1.5" onClick={() => approve(r)}>
                      ✓ {t('ratings.approve')}
                    </button>
                  )}
                  {r.status !== 'hidden' && (
                    <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setHiding(hiding === r.id ? null : r.id)}>
                      {t('ratings.hide')}
                    </button>
                  )}
                  <button type="button" className="btn-secondary px-3 py-1.5 text-red-600" onClick={() => remove(r)}>
                    {t('common.delete')}
                  </button>
                </div>
              </div>
              {hiding === r.id && (
                <form
                  className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    hide(r)
                  }}
                >
                  <input
                    className="input flex-1"
                    required
                    minLength={3}
                    maxLength={300}
                    placeholder={t('ratings.reasonPlaceholder')}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    autoFocus
                  />
                  <button className="btn-danger">{t('ratings.hide')}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
