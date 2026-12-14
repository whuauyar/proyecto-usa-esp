import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import { StarIcon } from './Stars'
import RememberMe from './RememberMe'
import { forgetVisitor, hasVisitorProfile, loadVisitorProfile, rememberVisitor } from '../../lib/visitorProfile'

/**
 * Formulario para calificar una OBRA (1 a 5 estrellas, comentario y nombre
 * opcionales). Las calificaciones se moderan antes de publicarse.
 */
export default function RatingDialog({
  slug,
  job,
  onClose,
  onRated,
}: {
  slug: string
  job: { id: number; name: string }
  onClose: () => void
  onRated: (jobId: number) => void
}) {
  const { t } = useTranslation()
  const [stars, setStars] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  // Nombre precargado con lo recordado en este dispositivo (el autorrelleno del navegador también puede ofrecerlo)
  const [authorName, setAuthorName] = useState(() => loadVisitorProfile().name)
  const [remember, setRemember] = useState(true)
  const [remembered, setRemembered] = useState(hasVisitorProfile)
  const [website, setWebsite] = useState('') // trampa para bots
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!stars) {
      setError(t('public.portfolio.pickStars'))
      return
    }
    setSending(true)
    setError(null)
    try {
      const res = await api<{ message: string }>(
        `/public/companies/${encodeURIComponent(slug)}/jobs/${job.id}/ratings`,
        { method: 'POST', body: { stars, comment: comment || null, authorName: authorName || null, website } }
      )
      if (authorName.trim() || !remember) rememberVisitor({ name: authorName }, remember)
      setDone(res.message)
      onRated(job.id)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'E_ALREADY_RATED') {
        onRated(job.id)
        setDone(errorMessage(err))
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setSending(false)
    }
  }

  const shown = hover || stars
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-fade-in w-full max-w-md rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="rating-title" className="text-lg font-semibold text-slate-900">
              {t('public.portfolio.rateTitle')}
            </h2>
            <p className="text-sm text-slate-500">{job.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="rounded-full px-2 text-xl text-slate-400 hover:bg-slate-100">
            ✕
          </button>
        </div>

        {done ? (
          <div className="py-8 text-center">
            <p className="text-4xl">⭐</p>
            <p className="mt-3 text-slate-700">{done}</p>
            <button type="button" className="btn-primary mt-6" onClick={onClose}>
              {t('common.close')}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4" id="rating-form" name="rating" autoComplete="on">
            <fieldset>
              <legend className="label">{t('public.portfolio.yourRating')}</legend>
              <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={stars === n}
                    aria-label={t('public.portfolio.starsN', { count: n })}
                    onMouseEnter={() => setHover(n)}
                    onClick={() => setStars(n)}
                    className="rounded p-0.5 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <StarIcon size={36} className={n <= shown ? 'text-amber-400' : 'text-slate-300'} />
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label className="label" htmlFor="rating-comment">
                {t('public.portfolio.comment')}
              </label>
              <textarea
                id="rating-comment"
                className="input min-h-24"
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <p className="mt-1 text-right text-xs text-slate-400">{comment.length}/500</p>
            </div>
            <div>
              <label className="label" htmlFor="rating-name">
                {t('public.portfolio.authorName')}
              </label>
              <input
                id="rating-name"
                name="name"
                type="text"
                autoComplete="name"
                className="input"
                maxLength={80}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
              />
              <div className="mt-1.5">
                <RememberMe
                  id="rating-remember"
                  remember={remember}
                  onRememberChange={setRemember}
                  showForget={remembered}
                  onForget={() => {
                    forgetVisitor()
                    setRemembered(false)
                    setAuthorName('')
                  }}
                />
              </div>
            </div>
            {/* Campo trampa: invisible para personas */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <p className="text-xs text-slate-500">ℹ️ {t('public.portfolio.moderated')}</p>
            <button type="submit" className="btn-primary w-full" disabled={sending}>
              {sending ? t('public.form.sending') : t('public.portfolio.sendRating')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
