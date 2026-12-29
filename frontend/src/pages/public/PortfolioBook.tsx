import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { RatingSummary } from '../../lib/types'
import { RatingLine } from './Stars'

export interface BookPhoto {
  id: number
  /** Original, para el visor ampliado */
  url: string
  /** Miniatura liviana para la grilla y el cuaderno */
  thumbUrl: string
  /** Texto de la foto: es lo que se ve en su hoja del cuaderno */
  caption: string | null
  /** null: foto subida por categoría, sin obra (no se califica) */
  jobId: number | null
  jobName: string | null
  rating: RatingSummary | null
}

export interface Chapter {
  key: string
  title: string
  photos: BookPhoto[]
}

type Page =
  | { kind: 'front' }
  | { kind: 'index' }
  | { kind: 'cover'; chapter: Chapter; number: number }
  | { kind: 'photo'; chapter: Chapter; photo: BookPhoto }
  | { kind: 'end' }
  | { kind: 'blank' }

type Flip = { dir: 1 | -1; to: number }

const FLIP_MS = 650
/** Páginas a cada lado de la actual que cargan su foto (el resto espera) */
const LOAD_AROUND = 3

function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

export function useReducedMotion() {
  return useMedia('(prefers-reduced-motion: reduce)')
}

/**
 * Cuaderno de trabajos con animación de pasar página (CSS 3D, sin librerías):
 * cada categoría es un capítulo con portada. En escritorio se ven dos páginas;
 * en móvil una, y se pasa deslizando. Con "reducir movimiento" cambia con un fundido.
 */
export default function PortfolioBook({
  chapters,
  companyName,
  onOpenPhoto,
  onRate,
  ratedJobs,
}: {
  chapters: Chapter[]
  companyName: string
  onOpenPhoto: (photoId: number) => void
  onRate: (photo: BookPhoto) => void
  ratedJobs: Set<number>
}) {
  const { t } = useTranslation()
  const desktop = useMedia('(min-width: 768px)')
  const reduced = useReducedMotion()
  const step = desktop ? 2 : 1

  const { pages, chapterStart } = useMemo(() => {
    const list: Page[] = [{ kind: 'front' }, { kind: 'index' }]
    const starts: number[] = []
    chapters.forEach((chapter, i) => {
      // En escritorio cada capítulo empieza en una página izquierda
      if (desktop && list.length % 2 === 1) list.push({ kind: 'blank' })
      starts.push(list.length)
      list.push({ kind: 'cover', chapter, number: i + 1 })
      for (const photo of chapter.photos) list.push({ kind: 'photo', chapter, photo })
    })
    if (desktop && list.length % 2 === 0) list.push({ kind: 'blank' })
    list.push({ kind: 'end' })
    if (desktop && list.length % 2 === 1) list.push({ kind: 'blank' })
    return { pages: list, chapterStart: starts }
  }, [chapters, desktop])

  const [page, setPage] = useState(0)
  const [flip, setFlip] = useState<Flip | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const touchX = useRef<number | null>(null)

  const align = useCallback((p: number) => (desktop ? p - (p % 2) : p), [desktop])
  const last = align(pages.length - 1)

  // Si cambia el filtro o el tamaño de pantalla, se vuelve al índice
  useEffect(() => {
    setPage(0)
    setFlip(null)
  }, [chapters, desktop])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const goTo = useCallback(
    (target: number) => {
      const to = Math.max(0, Math.min(last, align(target)))
      if (to === page || flip) return
      if (reduced) {
        setPage(to)
        return
      }
      setFlip({ dir: to > page ? 1 : -1, to })
      timer.current = window.setTimeout(() => {
        setPage(to)
        setFlip(null)
      }, FLIP_MS)
    },
    [align, flip, last, page, reduced]
  )
  const next = () => goTo(page + step)
  const prev = () => goTo(page - step)

  const render = (index: number): ReactNode => {
    const p = pages[index]
    if (!p) return <Paper />
    const near = Math.abs(index - page) <= LOAD_AROUND || (flip && Math.abs(index - flip.to) <= LOAD_AROUND)
    return (
      <PageView
        page={p}
        index={index}
        load={!!near}
        chapters={chapters}
        companyName={companyName}
        onChapter={(i) => goTo(chapterStart[i])}
        onOpenPhoto={onOpenPhoto}
        onRate={onRate}
        rated={p.kind === 'photo' && p.photo.jobId !== null && ratedJobs.has(p.photo.jobId)}
      />
    )
  }

  // Capas: páginas fijas debajo y la hoja que gira encima
  let left: number | null = null
  let right: number
  let leaf: { front: number | null; back: number | null; anim: string; side: 'left' | 'right' | 'full' } | null = null
  if (desktop) {
    left = page
    right = page + 1
    if (flip?.dir === 1) {
      right = flip.to + 1
      leaf = { front: page + 1, back: flip.to, anim: 'leaf-next', side: 'right' }
    } else if (flip?.dir === -1) {
      left = flip.to
      leaf = { front: page, back: flip.to + 1, anim: 'leaf-prev', side: 'left' }
    }
  } else {
    right = page
    if (flip?.dir === 1) {
      right = flip.to
      leaf = { front: page, back: null, anim: 'leaf-next', side: 'full' }
    } else if (flip?.dir === -1) {
      leaf = { front: flip.to, back: null, anim: 'leaf-in', side: 'full' }
    }
  }

  const currentChapter = (() => {
    let current = -1
    chapterStart.forEach((start, i) => {
      if (page >= start - (desktop ? 1 : 0)) current = i
    })
    return current
  })()

  const btn =
    'flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl text-slate-700 shadow-md ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-30'

  return (
    <div className="mt-6">
      {/* Índice de capítulos */}
      <nav aria-label={t('public.portfolio.chapters')} className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {chapters.map((c, i) => (
          <button
            key={c.key}
            type="button"
            onClick={() => goTo(chapterStart[i])}
            aria-current={i === currentChapter ? 'true' : undefined}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
              i === currentChapter
                ? 'border-brand bg-brand text-white'
                : 'border-slate-300 bg-white text-slate-600 hover:border-brand'
            }`}
          >
            {i + 1}. {c.title}
          </button>
        ))}
      </nav>

      <div
        role="region"
        aria-roledescription={t('public.portfolio.book')}
        aria-label={t('public.portfolio.book')}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') next()
          if (e.key === 'ArrowLeft') prev()
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return
          const dx = e.changedTouches[0].clientX - touchX.current
          if (Math.abs(dx) > 45) (dx < 0 ? next : prev)()
          touchX.current = null
        }}
        className="relative mx-auto select-none rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/30"
        style={{
          maxWidth: desktop ? 'min(1000px, calc((100vh - 230px) * 1.5))' : 'min(460px, calc((100vh - 230px) * 0.75))',
          minWidth: desktop ? 640 : 260,
          perspective: 2200,
        }}
      >
        <div
          className={`relative grid ${desktop ? 'grid-cols-2 aspect-[3/2]' : 'grid-cols-1 aspect-[3/4]'} rounded-xl bg-[#e9e4da] p-1.5 shadow-[0_20px_45px_-15px_rgba(15,23,42,0.45)]`}
        >
          {desktop && (
            <div key={`l${left}`} className={`relative overflow-hidden rounded-l-lg ${reduced ? 'animate-fade-in' : ''}`}>
              {render(left!)}
              <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black/15 to-transparent" />
            </div>
          )}
          <div key={`r${right}`} className={`relative overflow-hidden ${desktop ? 'rounded-r-lg' : 'rounded-lg'} ${reduced ? 'animate-fade-in' : ''}`}>
            {render(right)}
            {desktop && <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-black/15 to-transparent" />}
          </div>

          {/* Hoja que gira */}
          {leaf && (
            <div
              className="book-leaf pointer-events-none absolute top-1.5 bottom-1.5 z-10"
              style={{
                left: leaf.side === 'right' ? '50%' : '0.375rem',
                right: leaf.side === 'left' ? '50%' : '0.375rem',
                transformOrigin: leaf.side === 'left' ? 'right center' : 'left center',
                animationName: leaf.anim,
              }}
            >
              <div className={`book-face absolute inset-0 overflow-hidden ${leaf.side === 'left' ? 'rounded-l-lg' : 'rounded-r-lg'} bg-white`}>
                {leaf.front !== null ? render(leaf.front) : <Paper />}
                <div className="absolute inset-0 bg-black/20" style={{ animation: `leaf-shade ${FLIP_MS}ms ease-in-out` , opacity: 0 }} />
              </div>
              <div
                className={`book-face absolute inset-0 overflow-hidden ${leaf.side === 'left' ? 'rounded-r-lg' : 'rounded-l-lg'} bg-white`}
                style={{ transform: 'rotateY(180deg)' }}
              >
                {leaf.back !== null ? render(leaf.back) : <Paper />}
              </div>
            </div>
          )}
        </div>

        {/* Controles */}
        <div className="mt-4 flex items-center justify-center gap-4">
          <button type="button" className={btn} onClick={prev} disabled={page === 0} aria-label={t('public.portfolio.prevPage')}>
            ‹
          </button>
          <span className="min-w-24 text-center text-sm text-slate-500" aria-live="polite">
            {desktop
              ? t('public.portfolio.pages', { from: page + 1, to: Math.min(page + 2, pages.length), total: pages.length })
              : t('public.portfolio.page', { n: page + 1, total: pages.length })}
          </span>
          <button type="button" className={btn} onClick={next} disabled={page >= last} aria-label={t('public.portfolio.nextPage')}>
            ›
          </button>
        </div>
        {!desktop && <p className="mt-1 text-center text-xs text-slate-400">{t('public.portfolio.swipeHint')}</p>}
      </div>
    </div>
  )
}

function Paper({ children }: { children?: ReactNode }) {
  return (
    <div className="flex h-full w-full flex-col bg-[#fbfaf7] [background-image:linear-gradient(transparent_96%,rgba(148,163,184,0.12)_96%)] [background-size:100%_28px]">
      {children}
    </div>
  )
}

function PageView({
  page,
  index,
  load,
  chapters,
  companyName,
  onChapter,
  onOpenPhoto,
  onRate,
  rated,
}: {
  page: Page
  index: number
  load: boolean
  chapters: Chapter[]
  companyName: string
  onChapter: (i: number) => void
  onOpenPhoto: (id: number) => void
  onRate: (photo: BookPhoto) => void
  rated: boolean
}) {
  const { t } = useTranslation()
  const folio = <span className="absolute bottom-2 left-0 right-0 text-center text-[11px] text-slate-400">{index + 1}</span>

  if (page.kind === 'front') {
    const preview = chapters[0]?.photos[0]
    return (
      <div
        className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-8 text-center text-white"
        style={{ background: 'linear-gradient(150deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 50%, black))' }}
      >
        {preview && load && (
          <img src={preview.thumbUrl} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-20" />
        )}
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/70">{companyName}</p>
          <h3 className="mt-4 font-serif text-4xl">{t('public.portfolio.bookTitle')}</h3>
          <div className="mx-auto my-4 h-1 w-16 rounded" style={{ background: 'var(--brand-secondary)' }} />
          <p className="text-sm text-white/80">
            {t('public.portfolio.photosCount', { count: chapters.reduce((n, c) => n + c.photos.length, 0) })}
          </p>
        </div>
      </div>
    )
  }

  if (page.kind === 'index') {
    return (
      <Paper>
        <div className="flex h-full flex-col overflow-y-auto p-6 sm:p-8">
          <h3 className="font-serif text-3xl text-slate-900">{t('public.portfolio.chapters')}</h3>
          <div className="my-4 h-1 w-16 rounded bg-brand-2" />
          <ol className="pointer-events-auto mt-2 space-y-1">
            {chapters.map((c, i) => (
              <li key={c.key}>
                <button
                  type="button"
                  onClick={() => onChapter(i)}
                  className="flex w-full items-baseline gap-2 rounded px-1 py-1 text-left text-sm text-slate-700 hover:bg-white hover:text-brand"
                >
                  <span className="font-serif text-brand">{i + 1}.</span>
                  <span className="flex-1">{c.title}</span>
                  <span className="text-xs text-slate-400">{t('public.portfolio.photosCount', { count: c.photos.length })}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-auto pt-4 text-xs text-slate-400">{t('public.portfolio.indexHint')}</p>
        </div>
        {folio}
      </Paper>
    )
  }

  if (page.kind === 'cover') {
    const preview = page.chapter.photos[0]
    return (
      <div
        className="relative flex h-full w-full flex-col justify-end overflow-hidden text-white"
        style={{ background: 'linear-gradient(160deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 55%, black))' }}
      >
        {preview && load && (
          <img src={preview.thumbUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        )}
        <div className="relative p-6 sm:p-8">
          <p className="font-serif text-6xl text-white/30">{String(page.number).padStart(2, '0')}</p>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">{t('public.portfolio.chapter')}</p>
          <h3 className="mt-1 font-serif text-3xl">{page.chapter.title}</h3>
          <div className="my-3 h-1 w-12 rounded" style={{ background: 'var(--brand-secondary)' }} />
          <p className="text-sm text-white/80">{t('public.portfolio.photosCount', { count: page.chapter.photos.length })}</p>
        </div>
      </div>
    )
  }

  if (page.kind === 'photo') {
    const { photo } = page
    return (
      <Paper>
        <div className="flex h-full flex-col p-3 pb-7 sm:p-4 sm:pb-8">
          <p className="mb-2 truncate text-[11px] uppercase tracking-widest text-slate-400">{page.chapter.title}</p>
          <button
            type="button"
            onClick={() => onOpenPhoto(photo.id)}
            className="pointer-events-auto relative min-h-0 flex-1 overflow-hidden rounded-md bg-slate-200 shadow-inner focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
            aria-label={photo.caption ?? page.chapter.title}
          >
            {load && (
              <img src={photo.thumbUrl} alt={photo.caption ?? `${companyName} · ${page.chapter.title}`} loading="lazy" decoding="async" className="h-full w-full object-cover" />
            )}
          </button>
          {/* Pie de la hoja: el texto de la foto (sin el nombre de la obra) */}
          <div className="mt-2 flex min-h-[1.75rem] items-start justify-between gap-2">
            <div className="min-w-0">
              {photo.caption && (
                <p className="line-clamp-2 font-serif text-base leading-snug text-slate-900" title={photo.caption}>
                  {photo.caption}
                </p>
              )}
              {photo.rating && photo.rating.count > 0 && <RatingLine rating={photo.rating} size={13} />}
            </div>
            {photo.jobId !== null && (
              <button
                type="button"
                onClick={() => onRate(photo)}
                disabled={rated}
                className="pointer-events-auto shrink-0 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
              >
                {rated ? `✓ ${t('public.portfolio.rated')}` : `★ ${t('public.portfolio.rate')}`}
              </button>
            )}
          </div>
        </div>
        {folio}
      </Paper>
    )
  }

  if (page.kind === 'end') {
    return (
      <Paper>
        <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
          <p className="font-serif text-3xl text-slate-900">{t('public.portfolio.endTitle')}</p>
          <p className="text-sm text-slate-600">{t('public.portfolio.endText')}</p>
          <a href="#contact" className="btn-primary pointer-events-auto mt-2">
            {t('public.quote')}
          </a>
        </div>
        {folio}
      </Paper>
    )
  }

  return (
    <Paper>
      <div className="flex h-full items-center justify-center font-serif text-4xl text-slate-300" aria-hidden="true">❦</div>
      {folio}
    </Paper>
  )
}
