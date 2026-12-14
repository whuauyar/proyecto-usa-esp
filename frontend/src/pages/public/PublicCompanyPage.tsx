import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { PublicCompany, PublicJobGallery } from '../../lib/types'
import { waLink } from '../../lib/whatsapp'
import LanguageSwitcher from '../../components/LanguageSwitcher'
import CompanyLogo from '../../components/CompanyLogo'

const INITIAL_PHOTOS = 12

type Photo = PublicJobGallery['photos'][number] & { jobName: string }

/**
 * Página pública de una empresa (sin login): trabajos realizados, contacto
 * por WhatsApp y formulario. Usa el logo, los colores y el idioma de la empresa.
 */
export default function PublicCompanyPage() {
  const { slug = '' } = useParams()
  const { t, i18n } = useTranslation()
  const [company, setCompany] = useState<PublicCompany | null>(null)
  const [gallery, setGallery] = useState<PublicJobGallery[]>([])
  const [notFound, setNotFound] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<PublicCompany>(`/public/companies/${encodeURIComponent(slug)}`),
      api<PublicJobGallery[]>(`/public/companies/${encodeURIComponent(slug)}/photos`),
    ])
      .then(([c, g]) => {
        if (cancelled) return
        setCompany(c)
        setGallery(g)
        // Idioma de la empresa, salvo que el visitante ya haya elegido uno
        if (!localStorage.getItem('lang') && i18n.resolvedLanguage !== c.defaultLocale) {
          i18n.changeLanguage(c.defaultLocale)
        }
      })
      .catch(() => !cancelled && setNotFound(true))
    return () => {
      cancelled = true
    }
  }, [slug, i18n])

  // Colores de la marca
  useEffect(() => {
    if (!company) return
    const root = document.documentElement
    root.style.setProperty('--brand-primary', company.primaryColor)
    root.style.setProperty('--brand-secondary', company.secondaryColor ?? company.primaryColor)
  }, [company])

  const photos: Photo[] = useMemo(
    () => gallery.flatMap((job) => job.photos.map((p) => ({ ...p, jobName: job.name }))),
    [gallery]
  )

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <title>404</title>
        <p className="text-5xl">🔎</p>
        <p className="text-slate-600">{t('public.notFound')}</p>
        <LanguageSwitcher />
      </div>
    )
  }
  if (!company) return <p className="p-8 text-center text-slate-500">{t('common.loading')}</p>

  const waText = t('public.whatsappText')
  const whatsapp = company.whatsappNumber ? waLink(company.whatsappNumber, waText) : null
  const description = t('public.metaDescription', {
    name: company.name,
    industry: company.industry ?? t('public.work'),
  })
  const ogImage = photos[0]?.url ?? company.logoUrl ?? undefined
  const pageUrl = window.location.href.split('?')[0]
  const visiblePhotos = showAll ? photos : photos.slice(0, INITIAL_PHOTOS)
  const multipleJobs = gallery.length > 1

  return (
    <div className="min-h-screen bg-slate-50">
      {/* SEO / OpenGraph (React 19 los lleva al <head>) */}
      <title>{`${company.name}${company.industry ? ` · ${company.industry}` : ''}`}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={pageUrl} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={company.name} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={pageUrl} />
      <meta property="og:locale" content={i18n.resolvedLanguage === 'es' ? 'es_US' : 'en_US'} />
      {ogImage && <meta property="og:image" content={ogImage} />}
      <meta name="twitter:card" content={ogImage ? 'summary_large_image' : 'summary'} />
      <meta name="theme-color" content={company.primaryColor} />

      {/* Cabecera */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <CompanyLogo company={company} size={40} />
          <p className="min-w-0 flex-1 truncate font-semibold text-slate-900">{company.name}</p>
          <LanguageSwitcher />
          <a href="#contact" className="btn-primary hidden sm:inline-flex">
            {t('public.quote')}
          </a>
        </div>
      </header>

      {/* Presentación */}
      <section
        className="text-white"
        style={{
          background:
            'linear-gradient(135deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 65%, black))',
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:py-14">
          <div className="shrink-0 self-start rounded-2xl bg-white p-3 shadow-lg">
            <CompanyLogo company={company} size={96} />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold sm:text-4xl">{company.name}</h1>
            {company.industry && <p className="mt-1 text-lg text-white/85">{company.industry}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {company.licenseInfo && (
                <span className="rounded-full bg-white/15 px-3 py-1">✔ {company.licenseInfo}</span>
              )}
              {company.insuranceInfo && (
                <span className="rounded-full bg-white/15 px-3 py-1">✔ {company.insuranceInfo}</span>
              )}
              {company.address && <span className="rounded-full bg-white/15 px-3 py-1">📍 {company.address}</span>}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              {whatsapp && (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-5 py-2.5 font-semibold text-white shadow hover:brightness-95"
                >
                  <WhatsAppIcon className="h-5 w-5" /> {t('public.whatsappButton')}
                </a>
              )}
              <a
                href="#contact"
                className="inline-flex items-center rounded-lg bg-white px-5 py-2.5 font-semibold shadow hover:bg-slate-100"
                style={{ color: 'var(--brand-primary)' }}
              >
                {t('public.contactUs')}
              </a>
              {company.phone && (
                <a
                  href={`tel:${company.phone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex items-center rounded-lg border border-white/50 px-5 py-2.5 font-semibold hover:bg-white/10"
                >
                  📞 {company.phone}
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="h-1.5" style={{ background: 'var(--brand-secondary)' }} />
      </section>

      {/* Trabajos */}
      <main className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-2xl font-semibold text-slate-900">{t('public.work')}</h2>
        <p className="mt-1 text-slate-500">{t('public.workDesc')}</p>

        {photos.length === 0 ? (
          <p className="card mt-6 p-8 text-center text-slate-500">{t('public.noPhotos')}</p>
        ) : multipleJobs ? (
          <div className="mt-6 space-y-8">
            {gallery.map((job) => (
              <section key={job.id}>
                <h3 className="mb-3 font-semibold text-slate-800">
                  {job.name}
                  <span className="ml-2 text-sm font-normal text-slate-500">{t(`public.services.${job.workType}`)}</span>
                </h3>
                <PhotoGrid
                  photos={job.photos.map((p) => ({ ...p, jobName: job.name }))}
                  onOpen={(id) => setLightbox(photos.findIndex((p) => p.id === id))}
                />
              </section>
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <PhotoGrid photos={visiblePhotos} onOpen={(id) => setLightbox(photos.findIndex((p) => p.id === id))} />
            {!showAll && photos.length > INITIAL_PHOTOS && (
              <div className="mt-6 text-center">
                <button type="button" className="btn-secondary" onClick={() => setShowAll(true)}>
                  {t('public.showMore', { count: photos.length - INITIAL_PHOTOS })}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Contacto */}
        <ContactSection company={company} whatsapp={whatsapp} />
      </main>

      {/* Pie */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pb-24 pt-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:pb-6 sm:pr-24">
          <div>
            <p className="font-semibold text-slate-900">{company.name}</p>
            {company.address && <p>{company.address}</p>}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {company.phone && (
              <a href={`tel:${company.phone.replace(/[^\d+]/g, '')}`} className="hover:underline">
                📞 {company.phone}
              </a>
            )}
            {company.email && (
              <a href={`mailto:${company.email}`} className="hover:underline">
                ✉️ {company.email}
              </a>
            )}
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noreferrer" className="hover:underline">
                WhatsApp
              </a>
            )}
          </div>
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} {company.name}. {t('public.footer')}
          </p>
        </div>
      </footer>

      {/* Botón flotante de WhatsApp */}
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          aria-label={t('public.whatsappButton')}
          title={t('public.whatsappButton')}
          className="fixed bottom-5 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-105"
        >
          <WhatsAppIcon className="h-8 w-8" />
        </a>
      )}

      {lightbox !== null && photos[lightbox] && (
        <Lightbox photos={photos} index={lightbox} onChange={setLightbox} onClose={() => setLightbox(null)} />
      )}
    </div>
  )
}

function PhotoGrid({ photos, onOpen }: { photos: Photo[]; onOpen: (id: number) => void }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
      {photos.map((p, i) => (
        <button
          key={p.id}
          type="button"
          aria-label={p.caption ?? t('public.photo', { n: i + 1, total: photos.length })}
          onClick={() => onOpen(p.id)}
          className="group overflow-hidden rounded-lg bg-slate-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
        >
          <img
            src={p.url}
            alt={p.caption ?? p.jobName}
            loading="lazy"
            className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
          />
        </button>
      ))}
    </div>
  )
}

function Lightbox({
  photos,
  index,
  onChange,
  onClose,
}: {
  photos: Photo[]
  index: number
  onChange: (i: number) => void
  onClose: () => void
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
        src={photo.url}
        alt={photo.caption ?? photo.jobName}
        className="max-h-[88vh] max-w-[94vw] rounded object-contain"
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
      <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-white/80">
        {t('public.photo', { n: index + 1, total })}
      </p>
    </div>
  )
}

function ContactSection({ company, whatsapp }: { company: PublicCompany; whatsapp: string | null }) {
  const { t, i18n } = useTranslation()
  const empty = { name: '', email: '', phone: '', interest: '', message: '', website: '' }
  const [form, setForm] = useState(empty)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    setError(null)
    setFieldErrors({})
    try {
      await api(`/public/companies/${company.slug}/contact`, {
        method: 'POST',
        body: {
          ...form,
          phone: form.phone || null,
          interest: form.interest ? t(`public.services.${form.interest}`) : null,
          locale: i18n.resolvedLanguage === 'es' ? 'es' : 'en',
        },
      })
      setSent(true)
      setForm(empty)
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setFieldErrors(err.fieldErrors)
      else setError(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  return (
    <section id="contact" className="mt-14 scroll-mt-20">
      <div className="card overflow-hidden md:grid md:grid-cols-5">
        <div className="p-6 text-white md:col-span-2" style={{ background: 'var(--brand-primary)' }}>
          <h2 className="text-2xl font-semibold">{t('public.form.title')}</h2>
          <p className="mt-2 text-white/85">{t('public.form.desc')}</p>
          <ul className="mt-6 space-y-3 text-sm">
            {whatsapp && (
              <li>
                <a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold hover:underline">
                  <WhatsAppIcon className="h-5 w-5" /> {company.whatsappNumber}
                </a>
              </li>
            )}
            {company.phone && (
              <li>
                <a href={`tel:${company.phone.replace(/[^\d+]/g, '')}`} className="hover:underline">
                  📞 {company.phone}
                </a>
              </li>
            )}
            {company.email && (
              <li>
                <a href={`mailto:${company.email}`} className="hover:underline">
                  ✉️ {company.email}
                </a>
              </li>
            )}
          </ul>
        </div>

        <div className="p-6 md:col-span-3">
          {sent ? (
            <div className="py-8 text-center">
              <p className="text-4xl">✅</p>
              <p className="mt-3 text-slate-700">{t('public.form.sent')}</p>
              <button type="button" className="btn-secondary mt-5" onClick={() => setSent(false)}>
                {t('public.form.another')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3" noValidate={false}>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label={t('public.form.name')} error={fieldErrors.name}>
                  <input className="input" required minLength={2} maxLength={150} autoComplete="name" value={form.name} onChange={set('name')} />
                </FormField>
                <FormField label={t('public.form.email')} error={fieldErrors.email}>
                  <input className="input" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} />
                </FormField>
                <FormField label={`${t('public.form.phone')} (${t('common.optional')})`} error={fieldErrors.phone}>
                  <input className="input" type="tel" maxLength={30} autoComplete="tel" value={form.phone} onChange={set('phone')} />
                </FormField>
                <FormField label={t('public.form.interest')} error={fieldErrors.interest}>
                  <select className="input" value={form.interest} onChange={set('interest')}>
                    <option value="">{t('public.form.interestNone')}</option>
                    {(['interior', 'exterior', 'other'] as const).map((s) => (
                      <option key={s} value={s}>
                        {t(`public.services.${s}`)}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              <FormField label={t('public.form.message')} error={fieldErrors.message}>
                <textarea
                  className="input"
                  rows={4}
                  required
                  minLength={5}
                  maxLength={3000}
                  placeholder={t('public.form.messagePlaceholder')}
                  value={form.message}
                  onChange={set('message')}
                />
              </FormField>
              {/* Campo trampa para bots: invisible para las personas */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>
                  Website
                  <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
                </label>
              </div>
              {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <button type="submit" className="btn-primary w-full sm:w-auto" disabled={sending}>
                {sending ? t('public.form.sending') : t('public.form.send')}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

function FormField({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

function WhatsAppIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.04 3C9 3 3.28 8.7 3.28 15.73c0 2.25.59 4.45 1.7 6.39L3.17 29l7.07-1.85a12.74 12.74 0 0 0 5.8 1.4h.01c7.03 0 12.76-5.7 12.76-12.73C28.8 8.7 23.07 3 16.04 3Zm0 23.4h-.01a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-4.2 1.1 1.12-4.09-.25-.42a10.56 10.56 0 0 1-1.63-5.55c0-5.85 4.77-10.6 10.65-10.6 5.86 0 10.64 4.75 10.64 10.6 0 5.85-4.78 10.67-10.53 10.67Zm5.83-7.94c-.32-.16-1.89-.93-2.18-1.04-.29-.1-.5-.16-.72.16-.21.32-.82 1.04-1 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.58-.95-.84-1.59-1.88-1.78-2.2-.18-.32-.02-.49.14-.65.15-.14.32-.37.48-.56.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.72-1.72-.98-2.36-.26-.62-.52-.53-.72-.54h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.65s1.14 3.08 1.3 3.29c.16.21 2.24 3.42 5.43 4.8.76.33 1.35.52 1.81.67.76.24 1.45.2 2 .12.61-.09 1.89-.77 2.15-1.51.27-.75.27-1.38.19-1.52-.08-.13-.29-.21-.61-.37Z" />
    </svg>
  )
}
