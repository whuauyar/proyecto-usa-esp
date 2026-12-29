import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import { isEmail } from '../../lib/email'
import type { PublicCategory, PublicCompany, PublicGalleryResponse, PublicJobGallery } from '../../lib/types'
import PortfolioSection from './PortfolioSection'
import HeroSection from './HeroSection'
import type { PublicHero } from '../../lib/types'
import { waLink } from '../../lib/whatsapp'
import { heroPhotoUrls } from '../../lib/heroSlides'
import LanguageSwitcher from '../../components/LanguageSwitcher'
import { savedLanguage } from '../../i18n'
import CompanyLogo from '../../components/CompanyLogo'
import { useCompanyFavicon } from '../../lib/favicon'
import WhatsAppIcon from '../../components/WhatsAppIcon'
import ChatWidget from './ChatWidget'
import RememberMe from './RememberMe'
import { forgetVisitor, hasVisitorProfile, loadVisitorProfile, rememberVisitor } from '../../lib/visitorProfile'
import InterestSelect, { type Service } from './InterestSelect'

const DEFAULT_HERO: PublicHero = {
  background: { type: 'none' },
  overlay: 45,
  media: { type: 'none' },
  logoBackground: 'white',
}

/**
 * Página pública de una empresa (sin login): trabajos realizados, contacto
 * por WhatsApp y formulario. Usa el logo, los colores y el idioma de la empresa.
 */
export default function PublicCompanyPage() {
  const { slug = '' } = useParams()
  const { t, i18n } = useTranslation()
  const [company, setCompany] = useState<PublicCompany | null>(null)
  const [gallery, setGallery] = useState<PublicJobGallery[]>([])
  const [categories, setCategories] = useState<PublicCategory[]>([])
  const [notFound, setNotFound] = useState(false)
  // Fotos de Exterior que rotan como fondo de la cabecera
  const heroSlides = useMemo(() => heroPhotoUrls(gallery, categories), [gallery, categories])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<PublicCompany>(`/public/companies/${encodeURIComponent(slug)}`),
      api<PublicGalleryResponse>(`/public/companies/${encodeURIComponent(slug)}/photos`, { raw: true }),
    ])
      .then(([c, g]) => {
        if (cancelled) return
        setCompany(c)
        setGallery(g.data)
        setCategories(g.categories)
        // Idioma de la empresa (inglés si no tiene), salvo que el visitante ya haya elegido uno
        const companyLang = c.defaultLocale === 'es' ? 'es' : 'en'
        if (!savedLanguage() && i18n.resolvedLanguage !== companyLang) {
          i18n.changeLanguage(companyLang)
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

  // El servidor ya manda título y metaetiquetas en el HTML (data-seo): se quitan al poner las de la página
  useEffect(() => {
    if (company || notFound) document.head.querySelectorAll('[data-seo]').forEach((el) => el.remove())
  }, [company, notFound])

  // Logo de la empresa como icono de la pestaña
  useCompanyFavicon(company?.logoUrl, company?.hero?.logoBackground ?? 'white')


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
  const seo = company.seo?.[i18n.resolvedLanguage === 'es' ? 'es' : 'en']
  const description = seo?.description ?? t('public.metaDescription', {
    name: company.name,
    industry: company.industry ?? t('public.work'),
  })
  const heroBg = company.hero?.background
  const ogImage =
    (heroBg?.type === 'image' ? heroBg.imageUrl : heroBg?.type === 'video' ? heroBg.posterUrl : null) ??
    gallery[0]?.photos[0]?.url ??
    company.logoUrl ??
    undefined
  const pageUrl = window.location.href.split('?')[0]

  return (
    <div className="min-h-screen bg-slate-50">
      {/* SEO / OpenGraph (React 19 los lleva al <head>) */}
      <title>{seo?.title ?? company.name}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={pageUrl} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={seo?.title ?? company.name} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={pageUrl} />
      <meta property="og:locale" content={i18n.resolvedLanguage === 'es' ? 'es_US' : 'en_US'} />
      {ogImage && <meta property="og:image" content={ogImage} />}
      <meta name="twitter:card" content={ogImage ? 'summary_large_image' : 'summary'} />
      <meta name="theme-color" content={company.primaryColor} />

      {/* Cabecera */}
      <header className="sticky-safe-top z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <CompanyLogo company={company} size={40} background={company.hero?.logoBackground ?? 'white'} />
          <p className="min-w-0 flex-1 truncate font-semibold text-slate-900">{company.name}</p>
          <LanguageSwitcher />
          <a href="#contact" className="btn-primary hidden sm:inline-flex">
            {t('public.quote')}
          </a>
        </div>
      </header>

      {/* Presentación */}
      <HeroSection
        company={company}
        hero={company.hero ?? DEFAULT_HERO}
        slides={heroSlides}
        actions={
          <>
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
          </>
        }
      />

      {/* Trabajos */}
      <main className="mx-auto max-w-6xl px-4 py-10">
        {seo?.about && (
          <section className="mb-10">
            <h2 className="text-2xl font-semibold text-slate-900">{t('public.about')}</h2>
            <p className="mt-2 max-w-3xl whitespace-pre-line text-slate-600">{seo.about}</p>
          </section>
        )}
        <h2 className="text-2xl font-semibold text-slate-900">{t('public.work')}</h2>
        <p className="mt-1 text-slate-500">{t('public.workDesc')}</p>

        <PortfolioSection slug={slug} companyName={company.name} gallery={gallery} categories={categories} />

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

      {/* Botones flotantes: WhatsApp arriba y, debajo, el panel de mensajes */}
      <ChatWidget company={company} whatsapp={whatsapp} />

    </div>
  )
}

function ContactSection({ company, whatsapp }: { company: PublicCompany; whatsapp: string | null }) {
  const { t, i18n } = useTranslation()
  const empty = { name: '', email: '', phone: '', interest: '', message: '', website: '' }
  const [form, setForm] = useState(() => ({ ...empty, ...loadVisitorProfile() }))
  const [remember, setRemember] = useState(true)
  const [remembered, setRemembered] = useState(hasVisitorProfile)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!isEmail(form.email)) {
      setFieldErrors({ email: t('validation.email') })
      return
    }
    setSending(true)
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
      rememberVisitor(form, remember)
      setRemembered(remember)
      setSent(true)
      setForm({ ...empty, ...loadVisitorProfile() })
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
            <form onSubmit={handleSubmit} className="space-y-3" id="quote-form" name="quote" autoComplete="on">
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label={t('public.form.name')} error={fieldErrors.name}>
                  <input id="quote-name" name="name" type="text" className="input" required minLength={2} maxLength={150} autoComplete="name" value={form.name} onChange={set('name')} />
                </FormField>
                <FormField label={t('public.form.email')} error={fieldErrors.email}>
                  <input id="quote-email" name="email" className="input" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} />
                </FormField>
                <FormField label={`${t('public.form.phone')} (${t('common.optional')})`} error={fieldErrors.phone}>
                  <input id="quote-phone" name="phone" className="input" type="tel" maxLength={30} autoComplete="tel" value={form.phone} onChange={set('phone')} />
                </FormField>
                <FormField label={t('public.form.interest')} error={fieldErrors.interest}>
                  <InterestSelect value={form.interest as Service} onChange={(interest) => setForm((f) => ({ ...f, interest }))} />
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
              <RememberMe
                id="quote-remember"
                remember={remember}
                onRememberChange={setRemember}
                showForget={remembered}
                onForget={() => {
                  forgetVisitor()
                  setRemembered(false)
                  setForm((f) => ({ ...f, name: '', email: '', phone: '' }))
                }}
              />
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

