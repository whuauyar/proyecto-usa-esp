import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../lib/api'
import type { Company, HeroMedia, HeroSettings, HeroSlot, PublicCompany, PublicHero } from '../lib/types'
import HeroSection from '../pages/public/HeroSection'
import ImagePicker from './photos/PhotoPicker'
import { compressImage, MAX_UPLOAD_BYTES, uploadWithProgress } from '../lib/imageUpload'
import type { UploadHandle } from '../lib/imageUpload'

type Photo = { id: number; url: string; caption: string | null }
type Draft = Pick<HeroSettings, 'bgType' | 'bgPhotoId' | 'overlay' | 'mediaType' | 'mediaPhotoId' | 'embedUrl' | 'logoBackground' | 'chatGreetingEs' | 'chatGreetingEn' | 'serviceArea' | 'aboutEs' | 'aboutEn'>

const IMAGE_ACCEPT = 'image/*,.heic,.heif'
const VIDEO_ACCEPT = 'video/mp4,video/webm'
const MAX_VIDEO = 40 * 1024 * 1024

/** Misma regla que el backend, solo para la vista previa (el backend valida de verdad) */
function previewEmbed(raw: string | null): HeroMedia | null {
  if (!raw) return null
  try {
    const url = new URL(raw.trim())
    const host = url.hostname.replace(/^www\.|^m\./, '')
    let id: string | null = null
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
      id = url.pathname === '/watch' ? url.searchParams.get('v') : (url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? null)
    if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
      return {
        type: 'embed',
        provider: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`,
        thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      }
    }
    const vimeo = (host === 'vimeo.com' || host === 'player.vimeo.com') && url.pathname.match(/^\/(?:video\/)?(\d{6,12})(?:\/|$)/)
    if (vimeo) return { type: 'embed', provider: 'vimeo', embedUrl: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&dnt=1`, thumbnailUrl: null }
  } catch {
    /* enlace incompleto mientras se escribe */
  }
  return null
}

/**
 * Configuración de la cabecera de la página pública con vista previa en vivo.
 * La usan el company_admin (/company/hero) y el superadmin (/admin/companies/:id/hero).
 */
export default function HeroSettingsEditor({ company, apiBase }: { company: Company; apiBase: string }) {
  const { t } = useTranslation()
  const [settings, setSettings] = useState<HeroSettings | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [picker, setPicker] = useState<'bg' | 'media' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const uploadRef = useRef<UploadHandle<HeroSettings> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)

  const apply = (s: HeroSettings) => {
    setSettings(s)
    setDraft({
      bgType: s.bgType,
      bgPhotoId: s.bgPhotoId,
      overlay: s.overlay,
      mediaType: s.mediaType,
      mediaPhotoId: s.mediaPhotoId,
      embedUrl: s.embedUrl,
      logoBackground: s.logoBackground,
      chatGreetingEs: s.chatGreetingEs,
      chatGreetingEn: s.chatGreetingEn,
      serviceArea: s.serviceArea,
      aboutEs: s.aboutEs,
      aboutEn: s.aboutEn,
    })
  }

  useEffect(() => {
    api<HeroSettings>(apiBase).then(apply).catch((err) => setError(errorMessage(err)))
    api<Photo[]>(`${apiBase}/photos`).then(setPhotos).catch(() => {})
  }, [apiBase])

  const photoUrl = (id: number | null) => (id ? (photos.find((p) => p.id === id)?.url ?? null) : null)

  // Vista previa calculada con lo que hay en pantalla (sin guardar)
  const previewHero: PublicHero | null = useMemo(() => {
    if (!settings || !draft) return null
    const bgImage = photoUrl(draft.bgPhotoId) ?? settings.files['bg-image']
    const bgVideo = settings.files['bg-video']
    const mediaImage = photoUrl(draft.mediaPhotoId) ?? settings.files['media-image']
    const mediaVideo = settings.files['media-video']
    const background: PublicHero['background'] =
      draft.bgType === 'image' && bgImage
        ? { type: 'image', imageUrl: bgImage }
        : draft.bgType === 'video' && bgVideo
          ? { type: 'video', videoUrl: bgVideo, posterUrl: bgImage }
          : { type: 'none' }
    let media: HeroMedia = { type: 'none' }
    if (draft.mediaType === 'image' && mediaImage) media = { type: 'image', imageUrl: mediaImage }
    else if (draft.mediaType === 'video' && mediaVideo) media = { type: 'video', videoUrl: mediaVideo, posterUrl: mediaImage }
    else if (draft.mediaType === 'embed') media = previewEmbed(draft.embedUrl) ?? { type: 'none' }
    return { background, overlay: draft.overlay, media, logoBackground: draft.logoBackground }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, draft, photos])

  async function upload(slot: HeroSlot, original: File) {
    const isImage = slot.endsWith('image')
    setBusy(slot)
    setError(null)
    setProgress(0)
    try {
      // Las imágenes se comprimen en el navegador (2000 px, sin GPS) antes de subirlas
      const file = isImage ? await compressImage(original) : original
      if (file.size > (isImage ? MAX_UPLOAD_BYTES : MAX_VIDEO)) {
        setError(t(isImage ? 'hero.tooBigImage' : 'hero.tooBigVideo'))
        return
      }
      const form = new FormData()
      form.append('file', file, file.name)
      const handle = uploadWithProgress<HeroSettings>(`${apiBase}/${slot}`, form, setProgress)
      uploadRef.current = handle
      const s = await handle.promise
      setSettings(s)
      // Conserva lo que el usuario estaba editando, pero la foto subida reemplaza a la del portafolio
      setDraft((d) => d && { ...d, ...(slot === 'bg-image' ? { bgPhotoId: null } : {}), ...(slot === 'media-image' ? { mediaPhotoId: null } : {}) })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'E_ABORTED') return
      setError(err instanceof ApiError && err.status === 422 ? Object.values(err.fieldErrors)[0] ?? errorMessage(err) : errorMessage(err))
    } finally {
      uploadRef.current = null
      setBusy(null)
    }
  }

  async function removeFile(slot: HeroSlot) {
    setBusy(slot)
    try {
      apply(await api<HeroSettings>(`${apiBase}/${slot}`, { method: 'DELETE' }))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function save() {
    if (!draft) return
    setBusy('save')
    setError(null)
    setFieldErrors({})
    try {
      apply(await api<HeroSettings>(apiBase, { method: 'PATCH', body: draft }))
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setFieldErrors(err.fieldErrors)
      else setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  if (!settings || !draft || !previewHero) return <p className="text-slate-500">{error ?? t('common.loading')}</p>

  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch })
  const previewCompany: PublicCompany = { ...company, serviceArea: draft.serviceArea, hero: previewHero }

  return (
    <div className="space-y-6">
      {/* Vista previa en vivo */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
          <p className="text-sm font-medium text-slate-700">👁 {t('hero.preview')}</p>
          <p className="text-xs text-slate-400">{t('hero.previewHint')}</p>
        </div>
        <div className="overflow-x-auto">
          <div className="pointer-events-none min-w-[720px]" style={{ ['--brand-primary' as string]: company.primaryColor, ['--brand-secondary' as string]: company.secondaryColor ?? company.primaryColor }}>
            <HeroSection
              preview
              company={previewCompany}
              hero={previewHero}
              actions={
                <>
                  <span className="rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold">WhatsApp</span>
                  <span className="rounded-lg bg-white px-4 py-2 text-sm font-semibold" style={{ color: company.primaryColor }}>
                    {t('public.contactUs')}
                  </span>
                </>
              }
            />
          </div>
        </div>
      </section>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Fondo */}
        <section className="card space-y-4 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">{t('hero.background')}</h2>
            <p className="text-sm text-slate-500">{t('hero.backgroundHelp')}</p>
          </div>
          <Segmented
            value={draft.bgType}
            options={['none', 'image', 'video'] as const}
            label={(v) => t(`hero.bg.${v}`)}
            onChange={(bgType) => set({ bgType })}
          />
          {fieldErrors.bgType && <p className="text-sm text-red-600">{fieldErrors.bgType}</p>}

          {draft.bgType !== 'none' && (
            <MediaSlot
              title={draft.bgType === 'video' ? t('hero.posterImage') : t('hero.image')}
              hint={t('hero.imageRules')}
              accept={IMAGE_ACCEPT}
              current={photoUrl(draft.bgPhotoId) ?? settings.files['bg-image']}
              fromPortfolio={!!draft.bgPhotoId}
              busy={busy === 'bg-image'}
              progress={busy === 'bg-image' ? progress : undefined}
              onCancel={() => uploadRef.current?.abort()}
              onFile={(f) => upload('bg-image', f)}
              onPick={() => setPicker('bg')}
              onRemove={draft.bgPhotoId ? () => set({ bgPhotoId: null }) : settings.files['bg-image'] ? () => removeFile('bg-image') : undefined}
            />
          )}
          {draft.bgType === 'video' && (
            <MediaSlot
              title={t('hero.video')}
              hint={t('hero.bgVideoRules')}
              accept={VIDEO_ACCEPT}
              current={settings.files['bg-video']}
              video
              busy={busy === 'bg-video'}
              progress={busy === 'bg-video' ? progress : undefined}
              onCancel={() => uploadRef.current?.abort()}
              onFile={(f) => upload('bg-video', f)}
              onRemove={settings.files['bg-video'] ? () => removeFile('bg-video') : undefined}
            />
          )}
          {draft.bgType !== 'none' && (
            <div>
              <label className="label" htmlFor="hero-overlay">
                {t('hero.overlay')}: <strong>{draft.overlay}%</strong>
              </label>
              <input
                id="hero-overlay"
                type="range"
                min={0}
                max={80}
                step={5}
                value={draft.overlay}
                onChange={(e) => set({ overlay: Number(e.target.value) })}
                className="w-full accent-[var(--brand-primary)]"
              />
              <p className="text-xs text-slate-500">{t('hero.overlayHelp')}</p>
            </div>
          )}
        </section>

        {/* Media destacada */}
        <section className="card space-y-4 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">{t('hero.media')}</h2>
            <p className="text-sm text-slate-500">{t('hero.mediaHelp')}</p>
          </div>
          <Segmented
            value={draft.mediaType}
            options={['none', 'image', 'video', 'embed'] as const}
            label={(v) => t(`hero.mediaType.${v}`)}
            onChange={(mediaType) => set({ mediaType })}
          />
          {fieldErrors.mediaType && <p className="text-sm text-red-600">{fieldErrors.mediaType}</p>}
          {(draft.mediaType === 'image' || draft.mediaType === 'video') && (
            <MediaSlot
              title={draft.mediaType === 'video' ? t('hero.posterImageOptional') : t('hero.image')}
              hint={t('hero.imageRules')}
              accept={IMAGE_ACCEPT}
              current={photoUrl(draft.mediaPhotoId) ?? settings.files['media-image']}
              fromPortfolio={!!draft.mediaPhotoId}
              busy={busy === 'media-image'}
              progress={busy === 'media-image' ? progress : undefined}
              onCancel={() => uploadRef.current?.abort()}
              onFile={(f) => upload('media-image', f)}
              onPick={() => setPicker('media')}
              onRemove={draft.mediaPhotoId ? () => set({ mediaPhotoId: null }) : settings.files['media-image'] ? () => removeFile('media-image') : undefined}
            />
          )}
          {draft.mediaType === 'video' && (
            <MediaSlot
              title={t('hero.video')}
              hint={t('hero.videoRules')}
              accept={VIDEO_ACCEPT}
              current={settings.files['media-video']}
              video
              busy={busy === 'media-video'}
              progress={busy === 'media-video' ? progress : undefined}
              onCancel={() => uploadRef.current?.abort()}
              onFile={(f) => upload('media-video', f)}
              onRemove={settings.files['media-video'] ? () => removeFile('media-video') : undefined}
            />
          )}
          {draft.mediaType === 'embed' && (
            <div>
              <label className="label" htmlFor="hero-embed">
                {t('hero.embedUrl')}
              </label>
              <input
                id="hero-embed"
                className="input"
                inputMode="url"
                placeholder="https://www.youtube.com/watch?v=…"
                value={draft.embedUrl ?? ''}
                onChange={(e) => set({ embedUrl: e.target.value })}
              />
              {fieldErrors.embedUrl ? (
                <p className="mt-1 text-sm text-red-600">{fieldErrors.embedUrl}</p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  {draft.embedUrl && !previewEmbed(draft.embedUrl) ? `⚠ ${t('validation.embedUrl')}` : t('hero.embedHelp')}
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Logo */}
      <section className="card space-y-3 p-5">
        <div>
          <h2 className="font-semibold text-slate-900">{t('hero.logoBox')}</h2>
          <p className="text-sm text-slate-500">{t('hero.logoBoxHelp')}</p>
        </div>
        <Segmented
          value={draft.logoBackground}
          options={['white', 'transparent', 'dark'] as const}
          label={(v) => t(`hero.logoBg.${v}`)}
          onChange={(logoBackground) => set({ logoBackground })}
        />
      </section>

      {/* Buscadores: zona y presentación */}
      <section className="card space-y-3 p-5">
        <div>
          <h2 className="font-semibold text-slate-900">🔎 {t('hero.seo')}</h2>
          <p className="text-sm text-slate-500">{t('hero.seoHelp')}</p>
        </div>
        <div>
          <label className="label" htmlFor="hero-serviceArea">
            {t('hero.serviceArea')}
          </label>
          <input
            id="hero-serviceArea"
            className="input"
            maxLength={160}
            placeholder={t('hero.serviceAreaPlaceholder')}
            value={draft.serviceArea ?? ''}
            onChange={(e) => set({ serviceArea: e.target.value })}
          />
          {fieldErrors.serviceArea && <p className="mt-1 text-sm text-red-600">{fieldErrors.serviceArea}</p>}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {(['En', 'Es'] as const).map((l) => {
            const key = `about${l}` as const
            return (
              <div key={l}>
                <label className="label" htmlFor={`hero-${key}`}>
                  {t(`hero.${key}`)}
                </label>
                <textarea
                  id={`hero-${key}`}
                  className="input"
                  rows={5}
                  maxLength={1500}
                  value={draft[key] ?? ''}
                  onChange={(e) => set({ [key]: e.target.value })}
                />
                {fieldErrors[key] && <p className="mt-1 text-sm text-red-600">{fieldErrors[key]}</p>}
              </div>
            )
          })}
        </div>
      </section>

      {/* Saludo del panel de mensajes */}
      <section className="card space-y-3 p-5">
        <div>
          <h2 className="font-semibold text-slate-900">💬 {t('hero.chat')}</h2>
          <p className="text-sm text-slate-500">{t('hero.chatHelp')}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {(['Es', 'En'] as const).map((l) => {
            const key = `chatGreeting${l}` as const
            return (
              <div key={l}>
                <label className="label" htmlFor={`hero-${key}`}>
                  {t(`hero.${key}`)}
                </label>
                <textarea
                  id={`hero-${key}`}
                  className="input"
                  rows={3}
                  maxLength={500}
                  placeholder={t('chat.greeting', { lng: l.toLowerCase() })}
                  value={draft[key] ?? ''}
                  onChange={(e) => set({ [key]: e.target.value })}
                />
                {fieldErrors[key] && <p className="mt-1 text-sm text-red-600">{fieldErrors[key]}</p>}
              </div>
            )
          })}
        </div>
      </section>

      <div className="sticky bottom-3 flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        {saved && <span className="text-sm text-emerald-700">✓ {t('hero.saved')}</span>}
        <a href={`/c/${company.slug}`} target="_blank" rel="noreferrer" className="btn-secondary">
          {t('publicLink.open')} ↗
        </a>
        <button type="button" className="btn-primary" onClick={save} disabled={busy !== null}>
          {busy === 'save' ? t('common.saving') : t('common.save')}
        </button>
      </div>

      {picker && (
        <PhotoPicker
          photos={photos}
          selected={picker === 'bg' ? draft.bgPhotoId : draft.mediaPhotoId}
          onClose={() => setPicker(null)}
          onPick={(id) => {
            set(picker === 'bg' ? { bgPhotoId: id } : { mediaPhotoId: id })
            setPicker(null)
          }}
        />
      )}
    </div>
  )
}

function Segmented<T extends string>({
  value,
  options,
  label,
  onChange,
}: {
  value: T
  options: readonly T[]
  label: (v: T) => string
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${value === o ? 'bg-white text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900'}`}
        >
          {label(o)}
        </button>
      ))}
    </div>
  )
}

function MediaSlot({
  title,
  hint,
  accept,
  current,
  video = false,
  fromPortfolio = false,
  busy,
  progress,
  onCancel,
  onFile,
  onPick,
  onRemove,
}: {
  title: string
  hint: string
  accept: string
  current: string | null
  video?: boolean
  fromPortfolio?: boolean
  busy: boolean
  progress?: number
  onCancel?: () => void
  onFile: (f: File) => void
  onPick?: () => void
  onRemove?: () => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  let thumb: ReactNode = <span className="text-2xl text-slate-300">{video ? '🎬' : '🖼'}</span>
  if (current) {
    thumb = video ? (
      <video src={current} muted preload="metadata" className="h-full w-full object-cover" />
    ) : (
      <img src={current} alt="" className="h-full w-full object-cover" />
    )
  }
  return (
    <div className="flex gap-3 rounded-lg border border-slate-200 p-3">
      <div className="flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-100">{thumb}</div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="text-xs text-slate-500">{fromPortfolio ? `📁 ${t('hero.fromPortfolio')}` : hint}</p>
        {busy && progress !== undefined && (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.max(5, progress * 100)}%` }} />
            </div>
            <span className="text-xs text-slate-500">{Math.round(progress * 100)} %</span>
            {onCancel && (
              <button type="button" className="text-xs text-slate-500 hover:underline" onClick={onCancel}>
                {t('common.cancel')}
              </button>
            )}
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {!video && (
            <ImagePicker multiple={false} compact dropZone={false} disabled={busy} attachLabel={t('hero.upload')} onFiles={(files) => onFile(files[0])} />
          )}
          <input
            ref={input}
            type="file"
            accept={accept}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onFile(f)
              e.target.value = ''
            }}
          />
          {video && (
            <button type="button" className="btn-secondary px-3 py-1 text-xs" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? t('hero.uploading') : `⬆ ${t('hero.upload')}`}
            </button>
          )}
          {onPick && (
            <button type="button" className="btn-secondary px-3 py-1 text-xs" onClick={onPick}>
              {t('hero.pickFromPortfolio')}
            </button>
          )}
          {onRemove && (
            <button type="button" className="btn-secondary px-3 py-1 text-xs text-red-600" disabled={busy} onClick={onRemove}>
              {t('hero.remove')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function PhotoPicker({
  photos,
  selected,
  onPick,
  onClose,
}: {
  photos: Photo[]
  selected: number | null
  onPick: (id: number) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">{t('hero.pickFromPortfolio')}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="text-xl text-slate-400">
            ✕
          </button>
        </div>
        {photos.length === 0 && <p className="py-8 text-center text-slate-500">{t('hero.noPublicPhotos')}</p>}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPick(p.id)}
              className={`overflow-hidden rounded-lg ring-offset-2 ${selected === p.id ? 'ring-4 ring-brand' : 'ring-1 ring-slate-200 hover:ring-brand/60'}`}
            >
              <img src={p.url} alt={p.caption ?? ''} loading="lazy" className="aspect-square w-full object-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
