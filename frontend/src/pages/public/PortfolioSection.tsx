import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PublicCategory, PublicJobGallery } from '../../lib/types'
import PortfolioBook, { useReducedMotion } from './PortfolioBook'
import type { BookPhoto, Chapter } from './PortfolioBook'
import RatingDialog from './RatingDialog'
import { RatingLine } from './Stars'

const GROUP_PREVIEW = 12
const OTHERS = 'others'

type View = 'book' | 'grid'

/**
 * Trabajos de la empresa: filtros por categoría, vista de cuaderno o de
 * cuadrícula, visor de fotos y calificación con estrellas por obra.
 */
export default function PortfolioSection({
  slug,
  companyName,
  gallery,
  categories,
}: {
  slug: string
  companyName: string
  gallery: PublicJobGallery[]
  categories: PublicCategory[]
}) {
  const { t, i18n } = useTranslation()
  const reduced = useReducedMotion()
  const storageKey = `rated_jobs_${slug}`
  const [view, setView] = useState<View>(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'grid' : 'book'))
  const [filter, setFilter] = useState<string>('all')
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [rating, setRating] = useState<{ id: number; name: string } | null>(null)
  const [rated, setRated] = useState<Set<number>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(storageKey) ?? '[]'))
    } catch {
      return new Set()
    }
  })

  const catName = useCallback(
    (c: PublicCategory) => (i18n.resolvedLanguage === 'es' ? c.nameEs : c.nameEn),
    [i18n.resolvedLanguage]
  )

  // Todas las fotos con su obra y su categoría efectiva
  const allPhotos = useMemo(
    () =>
      gallery.flatMap((job) =>
        job.photos.map((p) => ({
          id: p.id,
          url: p.url,
          thumbUrl: p.thumbUrl ?? p.url,
          // Pie en el idioma de la página (español si lo hay; si no, el general)
          caption: (i18n.resolvedLanguage === 'es' ? p.captionEs || p.caption : p.caption || p.captionEs) ?? null,
          jobId: job.id,
          jobName: job.name,
          rating: job.rating,
          categoryKey: p.categoryId ? String(p.categoryId) : OTHERS,
        }))
      ),
    [gallery, i18n.resolvedLanguage]
  )

  // Capítulos: una categoría con fotos = un capítulo; lo demás va a "Otros trabajos"
  const chapters: Chapter[] = useMemo(() => {
    const list: Chapter[] = []
    for (const c of categories) {
      const photos = allPhotos.filter((p) => p.categoryKey === String(c.id))
      if (photos.length) list.push({ key: String(c.id), title: catName(c), photos })
    }
    const others = allPhotos.filter((p) => p.categoryKey === OTHERS)
    if (others.length) {
      list.push({ key: OTHERS, title: list.length ? t('public.portfolio.others') : t('public.portfolio.allWork'), photos: others })
    }
    return list
  }, [allPhotos, categories, catName, t])

  useEffect(() => {
    if (filter !== 'all' && !chapters.some((c) => c.key === filter)) setFilter('all')
  }, [chapters, filter])

  const visibleChapters = useMemo(
    () => (filter === 'all' ? chapters : chapters.filter((c) => c.key === filter)),
    [chapters, filter]
  )
  const visiblePhotos: BookPhoto[] = useMemo(() => visibleChapters.flatMap((c) => c.photos), [visibleChapters])

  const markRated = (jobId: number) => {
    setRated((prev) => {
      const next = new Set(prev).add(jobId)
      localStorage.setItem(storageKey, JSON.stringify([...next]))
      return next
    })
  }
  const openPhoto = (id: number) => setLightbox(visiblePhotos.findIndex((p) => p.id === id))
  const askRating = (p: { jobId: number | null; jobName: string | null }) => {
    if (p.jobId !== null) setRating({ id: p.jobId, name: p.jobName ?? '' })
  }

  if (allPhotos.length === 0) {
    return <p className="card mt-6 p-8 text-center text-slate-500">{t('public.noPhotos')}</p>
  }

  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
      active ? 'bg-brand text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-brand'
    }`

  return (
    <>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Filtros por categoría */}
        {chapters.length > 1 ? (
          <div role="tablist" aria-label={t('public.portfolio.filter')} className="flex gap-2 overflow-x-auto pb-1">
            <button type="button" role="tab" aria-selected={filter === 'all'} className={chip(filter === 'all')} onClick={() => setFilter('all')}>
              {t('public.portfolio.all')} <span className="opacity-70">{allPhotos.length}</span>
            </button>
            {chapters.map((c) => (
              <button key={c.key} type="button" role="tab" aria-selected={filter === c.key} className={chip(filter === c.key)} onClick={() => setFilter(c.key)}>
                {c.title} <span className="opacity-70">{c.photos.length}</span>
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        {/* Vista */}
        <div className="flex shrink-0 self-end rounded-lg bg-white p-1 ring-1 ring-slate-200 sm:self-auto">
          {(['book', 'grid'] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${view === v ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {v === 'book' ? `📖 ${t('public.portfolio.bookView')}` : `▦ ${t('public.portfolio.gridView')}`}
            </button>
          ))}
        </div>
      </div>

      {view === 'book' ? (
        <PortfolioBook
          chapters={visibleChapters}
          companyName={companyName}
          onOpenPhoto={openPhoto}
          onRate={askRating}
          ratedJobs={rated}
        />
      ) : (
        <PortfolioGrid key={filter} chapters={visibleChapters} onOpenPhoto={openPhoto} onRate={askRating} rated={rated} />
      )}

      <p className="mt-4 text-center text-xs text-slate-400">ℹ️ {t('public.portfolio.moderated')}</p>
      {reduced && view === 'book' && <p className="sr-only">{t('public.portfolio.reducedMotion')}</p>}

      {lightbox !== null && visiblePhotos[lightbox] && (
        <Lightbox
          photos={visiblePhotos}
          index={lightbox}
          onChange={setLightbox}
          onClose={() => setLightbox(null)}
          onRate={askRating}
          rated={rated}
        />
      )}
      {rating && <RatingDialog slug={slug} job={rating} onClose={() => setRating(null)} onRated={markRated} />}
    </>
  )
}

/** Cuadrícula agrupada por capítulo y obra, con fundido al aparecer */
function PortfolioGrid({
  chapters,
  onOpenPhoto,
  onRate,
  rated,
}: {
  chapters: Chapter[]
  onOpenPhoto: (id: number) => void
  onRate: (p: BookPhoto) => void
  rated: Set<number>
}) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  return (
    <div className="mt-6 space-y-10">
      {chapters.map((chapter) => {
        // Obras dentro del capítulo (null: fotos sin obra)
        const jobs = new Map<number | null, BookPhoto[]>()
        for (const p of chapter.photos) jobs.set(p.jobId, [...(jobs.get(p.jobId) ?? []), p])
        return (
          <section key={chapter.key} className="animate-fade-in">
            {chapters.length > 1 && <h3 className="mb-4 font-serif text-xl text-slate-900">{chapter.title}</h3>}
            <div className="space-y-6">
              {[...jobs.values()].map((photos) => {
                const first = photos[0]
                const groupKey = `${chapter.key}-${first.jobId ?? 'loose'}`
                const isJob = first.jobId !== null
                const open = expanded.has(groupKey)
                const shown = open ? photos : photos.slice(0, GROUP_PREVIEW)
                return (
                  <div key={groupKey}>
                    {isJob && (
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="font-semibold text-slate-800">{first.jobName}</p>
                        {first.rating && <RatingLine rating={first.rating} />}
                      </div>
                      <button
                        type="button"
                        disabled={rated.has(first.jobId!)}
                        onClick={() => onRate(first)}
                        className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
                      >
                        {rated.has(first.jobId!) ? `✓ ${t('public.portfolio.rated')}` : `★ ${t('public.portfolio.rateWork')}`}
                      </button>
                    </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                      {shown.map((p, i) => (
                        <button
                          key={p.id}
                          type="button"
                          aria-label={p.caption ?? t('public.photo', { n: i + 1, total: photos.length })}
                          onClick={() => onOpenPhoto(p.id)}
                          className="animate-fade-in group overflow-hidden rounded-lg bg-slate-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
                          style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
                        >
                          <img
                            src={p.thumbUrl}
                            alt={p.caption ?? ''}
                            loading="lazy"
                            decoding="async"
                            className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                    {!open && photos.length > GROUP_PREVIEW && (
                      <div className="mt-4 text-center">
                        <button type="button" className="btn-secondary" onClick={() => setExpanded((s) => new Set(s).add(groupKey))}>
                          {t('public.showMore', { count: photos.length - GROUP_PREVIEW })}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Lightbox({
  photos,
  index,
  onChange,
  onClose,
  onRate,
  rated,
}: {
  photos: BookPhoto[]
  index: number
  onChange: (i: number) => void
  onClose: () => void
  onRate: (p: BookPhoto) => void
  rated: Set<number>
}) {
  const { t } = useTranslation()
  const total = photos.length
  const go = useCallback((delta: number) => onChange((index + delta + total) % total), [index, total, onChange])
  const [touchX, setTouchX] = useState<number | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [go, onClose])

  const photo = photos[index]
  const btn = 'absolute top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-3 text-2xl text-white hover:bg-white/30'
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('public.photo', { n: index + 1, total })}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
      onClick={onClose}
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return
        const dx = e.changedTouches[0].clientX - touchX
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        setTouchX(null)
      }}
    >
      <img
        key={photo.id}
        src={photo.url}
        alt={photo.caption ?? ''}
        className="animate-fade-in max-h-[78vh] max-w-[94vw] rounded object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <button type="button" aria-label={t('common.close')} onClick={onClose} className="absolute right-4 top-4 rounded-full bg-white/15 px-3 py-1.5 text-xl text-white hover:bg-white/30">
        ✕
      </button>
      {total > 1 && (
        <>
          <button type="button" aria-label={t('public.prev')} className={`${btn} left-3`} onClick={(e) => (e.stopPropagation(), go(-1))}>
            ‹
          </button>
          <button type="button" aria-label={t('public.next')} className={`${btn} right-3`} onClick={(e) => (e.stopPropagation(), go(1))}>
            ›
          </button>
        </>
      )}
      <div
        className="absolute bottom-4 left-1/2 flex w-[94vw] max-w-xl -translate-x-1/2 flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center text-sm text-white/85"
        onClick={(e) => e.stopPropagation()}
      >
        {photo.caption && <span className="font-medium text-white">{photo.caption}</span>}
        {photo.jobId !== null && (
          <>
            {photo.rating && photo.rating.count > 0 && <RatingLine rating={photo.rating} light />}
            <button
              type="button"
              disabled={rated.has(photo.jobId)}
              onClick={() => onRate(photo)}
              className="rounded-full bg-amber-400 px-3 py-1 text-xs font-semibold text-slate-900 hover:bg-amber-300 disabled:bg-white/20 disabled:text-white/70"
            >
              {rated.has(photo.jobId) ? `✓ ${t('public.portfolio.rated')}` : `★ ${t('public.portfolio.rateWork')}`}
            </button>
          </>
        )}
        <span className="text-white/60">{t('public.photo', { n: index + 1, total })}</span>
      </div>
    </div>
  )
}
