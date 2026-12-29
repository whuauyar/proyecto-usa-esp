import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { HeroMedia, LogoBackground, PublicCompany, PublicHero } from '../../lib/types'
import CompanyLogo from '../../components/CompanyLogo'
import { randomIndex } from '../../lib/heroSlides'

/** Cada cuánto cambia la foto de fondo rotativa */
const SLIDE_MS = 6000

const LOGO_BOX: Record<LogoBackground, string> = {
  white: 'bg-white shadow-lg',
  transparent: 'bg-transparent',
  dark: 'bg-slate-950 shadow-lg ring-1 ring-white/10',
}

type NetworkInfo = { saveData?: boolean; effectiveType?: string }

/**
 * ¿Se puede reproducir el video de fondo? No en móvil, ni con "reducir
 * movimiento", ni con ahorro de datos o conexión lenta: ahí solo se ve el póster.
 */
function useBackgroundVideoAllowed(forceDesktop = false) {
  const check = () => {
    const desktop = forceDesktop || window.matchMedia('(min-width: 768px)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const conn = (navigator as Navigator & { connection?: NetworkInfo }).connection
    const slow = !!conn && (conn.saveData === true || ['slow-2g', '2g', '3g'].includes(conn.effectiveType ?? ''))
    return desktop && !reduced && !slow
  }
  const [allowed, setAllowed] = useState(check)
  useEffect(() => {
    const queries = ['(min-width: 768px)', '(prefers-reduced-motion: reduce)'].map((q) => window.matchMedia(q))
    const on = () => setAllowed(check())
    queries.forEach((q) => q.addEventListener('change', on))
    return () => queries.forEach((q) => q.removeEventListener('change', on))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceDesktop])
  return allowed
}

/**
 * Fondo rotativo: arranca en una foto al azar y cada pocos segundos pasa a otra
 * (nunca la misma) con un fundido. La siguiente se precarga antes de mostrarse.
 * Con "reducir movimiento" se queda fija en la primera.
 */
function RotatingBackground({ urls }: { urls: string[] }) {
  const [current, setCurrent] = useState(() => randomIndex(urls.length))
  const [previous, setPrevious] = useState(-1)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    if (reduced || urls.length < 2 || current < 0) return
    let cancelled = false
    const next = randomIndex(urls.length, current)
    // Precarga de la siguiente mientras se ve la actual
    const img = new Image()
    img.decoding = 'async'
    img.src = urls[next]
    const ready = img.decode().catch(() => undefined)
    const timer = window.setTimeout(() => {
      ready.then(() => {
        if (cancelled) return
        setPrevious(current)
        setCurrent(next)
      })
    }, SLIDE_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [current, reduced, urls])

  if (current < 0) return null
  const cls = 'absolute inset-0 -z-20 h-full w-full object-cover'
  return (
    <>
      {previous >= 0 && previous !== current && (
        <img key={`p${urls[previous]}`} src={urls[previous]} alt="" aria-hidden="true" className={cls} />
      )}
      <img
        key={`c${urls[current]}`}
        src={urls[current]}
        alt=""
        aria-hidden="true"
        decoding="async"
        fetchPriority="high"
        className={`${cls} ${previous >= 0 ? 'hero-slide-in' : ''}`}
        data-hero-slide=""
      />
    </>
  )
}

/**
 * Cabecera de la página pública: fondo (degradado, imagen o video) con
 * overlay oscuro, logo, datos de la empresa, botones y media destacada.
 * Se usa igual en la página y en la vista previa del panel.
 */
export default function HeroSection({
  company,
  hero,
  actions,
  slides = [],
  preview = false,
}: {
  company: PublicCompany
  hero: PublicHero
  actions?: ReactNode
  /** Fotos de trabajos (Exterior) que rotan como fondo; el video configurado tiene prioridad */
  slides?: string[]
  /** En la vista previa del panel se muestra siempre en formato de escritorio */
  preview?: boolean
}) {
  const videoAllowed = useBackgroundVideoAllowed(preview)
  const bg = hero.background
  const hasMedia = hero.media.type !== 'none'
  const poster = bg.type === 'image' ? bg.imageUrl : bg.type === 'video' ? bg.posterUrl : null
  // Fondo rotativo: fotos de trabajos + la imagen de hero configurada (si la hay). Con video, manda el video.
  const slideUrls = useMemo(() => {
    if (bg.type === 'video' || slides.length === 0) return []
    return [...new Set(bg.type === 'image' ? [bg.imageUrl, ...slides] : slides)]
  }, [bg, slides])
  const rotating = slideUrls.length > 0

  return (
    <section
      className="relative isolate overflow-hidden text-white"
      style={{
        background:
          'linear-gradient(135deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 65%, black))',
      }}
    >
      {/* Fondo */}
      {/* key: si cambia el conjunto de fotos, vuelve a empezar al azar */}
      {rotating && <RotatingBackground key={slideUrls.join('|')} urls={slideUrls} />}
      {!rotating && poster && (
        <img src={poster} alt="" aria-hidden="true" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      )}
      {bg.type === 'video' && videoAllowed && (
        <video
          key={bg.videoUrl}
          className="absolute inset-0 -z-20 h-full w-full object-cover"
          src={bg.videoUrl}
          poster={bg.posterUrl ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />
      )}
      {(bg.type !== 'none' || rotating) && (
        <div className="absolute inset-0 -z-10 bg-black" style={{ opacity: hero.overlay / 100 }} aria-hidden="true" />
      )}

      <div
        className={`mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 ${preview ? 'flex-row items-center py-10' : 'sm:py-14 md:flex-row md:items-center'} ${hasMedia ? 'md:gap-10' : ''}`}
      >
        <div className={`flex min-w-0 flex-1 flex-col gap-6 ${preview ? 'flex-row items-center' : 'sm:flex-row sm:items-center'}`}>
          <div className={`shrink-0 self-start rounded-2xl p-2 ${LOGO_BOX[hero.logoBackground]}`}>
            <CompanyLogo
              company={company}
              size={preview ? 104 : 128}
              background={hero.logoBackground}
              className="rounded-xl"
              wide
            />
          </div>
          <div className="min-w-0 flex-1 [text-shadow:0_1px_12px_rgba(0,0,0,0.35)]">
            <h1 className="text-3xl font-bold sm:text-4xl">{company.name}</h1>
            {(company.industry || company.serviceArea) && (
              <p className="mt-1 text-lg text-white/85">{[company.industry, company.serviceArea].filter(Boolean).join(' · ')}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {company.licenseInfo && <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">✔ {company.licenseInfo}</span>}
              {company.insuranceInfo && <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">✔ {company.insuranceInfo}</span>}
              {company.address && <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">📍 {company.address}</span>}
            </div>
            {actions && <div className="mt-6 flex flex-wrap gap-3 [text-shadow:none]">{actions}</div>}
          </div>
        </div>

        {hasMedia && (
          <div className={`w-full shrink-0 ${preview ? 'w-[42%]' : 'md:w-[44%]'}`}>
            <FeaturedMedia media={hero.media} />
          </div>
        )}
      </div>
      <div className="h-1.5" style={{ background: 'var(--brand-secondary)' }} />
    </section>
  )
}

/** Media destacada: imagen, video con controles o YouTube/Vimeo con fachada */
function FeaturedMedia({ media }: { media: HeroMedia }) {
  const { t } = useTranslation()
  const [playing, setPlaying] = useState(false)
  useEffect(() => setPlaying(false), [media])
  const frame = 'aspect-video w-full overflow-hidden rounded-2xl bg-black/30 shadow-2xl ring-1 ring-white/15'

  if (media.type === 'image') {
    return <img src={media.imageUrl} alt="" loading="lazy" decoding="async" className={`${frame} object-cover`} />
  }
  if (media.type === 'video') {
    return (
      <video
        className={`${frame} object-cover`}
        src={media.videoUrl}
        poster={media.posterUrl ?? undefined}
        controls
        preload="metadata"
        playsInline
      />
    )
  }
  if (media.type === 'embed') {
    if (playing) {
      return (
        <iframe
          className={frame}
          src={media.embedUrl}
          title={t('hero.videoTitle')}
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )
    }
    // Fachada: no se carga nada del proveedor hasta que el visitante pulsa play
    return (
      <button
        type="button"
        onClick={() => setPlaying(true)}
        aria-label={t('hero.playVideo')}
        className={`${frame} group relative block focus:outline-none focus-visible:ring-4 focus-visible:ring-white/60`}
      >
        {media.thumbnailUrl ? (
          <img src={media.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-sm text-white/60">
            Vimeo
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition group-hover:bg-black/10">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-xl transition group-hover:scale-110">
            <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </span>
      </button>
    )
  }
  return null
}
