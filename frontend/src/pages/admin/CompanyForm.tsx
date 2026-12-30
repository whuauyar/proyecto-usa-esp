import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, api, errorMessage } from '../../lib/api'
import type { Company } from '../../lib/types'
import Field from '../../components/Field'
import LogoUploader from '../../components/LogoUploader'
import { TIMEZONES } from '../../components/NotificationEmailCard'

type FormState = {
  name: string
  slug: string
  legalName: string
  primaryColor: string
  secondaryColor: string
  whatsappNumber: string
  email: string
  notificationEmail: string
  timezone: string
  phone: string
  address: string
  licenseInfo: string
  insuranceInfo: string
  registrationNumber: string
  industry: string
  defaultLocale: 'es' | 'en'
  isActive: boolean
}

const TEXT_FIELDS = [
  'legalName',
  'industry',
  'phone',
  'whatsappNumber',
  'email',
  'notificationEmail',
  'address',
  'licenseInfo',
  'insuranceInfo',
  'registrationNumber',
] as const

function toForm(c?: Company): FormState {
  return {
    name: c?.name ?? '',
    slug: c?.slug ?? '',
    legalName: c?.legalName ?? '',
    primaryColor: c?.primaryColor ?? '#1F5C99',
    secondaryColor: c?.secondaryColor ?? '#F2A900',
    whatsappNumber: c?.whatsappNumber ?? '',
    email: c?.email ?? '',
    notificationEmail: c?.notificationEmail ?? '',
    timezone: c?.timezone ?? 'America/New_York',
    phone: c?.phone ?? '',
    address: c?.address ?? '',
    licenseInfo: c?.licenseInfo ?? '',
    insuranceInfo: c?.insuranceInfo ?? '',
    registrationNumber: c?.registrationNumber ?? '',
    industry: c?.industry ?? '',
    defaultLocale: c?.defaultLocale ?? 'en',
    isActive: c?.isActive ?? true,
  }
}

function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export default function CompanyForm({
  company,
  onSaved,
  onCancel,
}: {
  company?: Company
  onSaved: (company: Company) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState<FormState>(() => toForm(company))
  const [slugTouched, setSlugTouched] = useState(Boolean(company))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  // undefined = sin cambios, File = subir, null = quitar
  const [logoChange, setLogoChange] = useState<File | null | undefined>(undefined)

  // Mismo dato que Correo → "Nombre del remitente". undefined = cargando o no se pudo leer
  const [mail, setMail] = useState<{ fromName: string | null } | null | undefined>(undefined)
  const [mailFromName, setMailFromName] = useState('')
  const companyId = company?.id

  useEffect(() => {
    if (!companyId) return
    api<{ settings: { fromName: string | null } | null }>(`/admin/companies/${companyId}/mail`)
      .then(({ settings }) => {
        setMail(settings)
        setMailFromName(settings?.fromName ?? '')
      })
      .catch(() => {})
  }, [companyId])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const body: Record<string, unknown> = { ...form }
    for (const key of [...TEXT_FIELDS, 'secondaryColor'] as const) {
      body[key] = form[key].trim() === '' ? null : form[key].trim()
    }
    if (mail) body.mailFromName = mailFromName.trim() || null
    try {
      let saved = company
        ? await api<Company>(`/admin/companies/${company.id}`, { method: 'PATCH', body })
        : await api<Company>('/admin/companies', { method: 'POST', body })
      if (logoChange) {
        const data = new FormData()
        data.append('logo', logoChange)
        saved = await api<Company>(`/admin/companies/${saved.id}/logo`, { method: 'POST', body: data })
      } else if (logoChange === null && saved.logoUrl) {
        saved = await api<Company>(`/admin/companies/${saved.id}/logo`, { method: 'DELETE' })
      }
      onSaved(saved)
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  const fe = error instanceof ApiError ? error.fieldErrors : {}

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error != null && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage(error)}
        </div>
      )}
      <LogoUploader
        currentUrl={company?.logoUrl ?? null}
        onChange={setLogoChange}
        error={fe.logo}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.fields.name')} error={fe.name}>
          <input
            className="input"
            value={form.name}
            onChange={(e) => {
              set('name', e.target.value)
              if (!slugTouched) set('slug', slugify(e.target.value))
            }}
            required
          />
        </Field>
        <Field label={t('admin.fields.slug')} error={fe.slug} help={t('admin.fields.slugHelp')}>
          <input
            className="input font-mono"
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true)
              set('slug', e.target.value)
            }}
            required
          />
        </Field>
        <Field label={t('admin.fields.primaryColor')} error={fe.primaryColor}>
          <div className="flex gap-2">
            <input
              type="color"
              className="h-10 w-12 cursor-pointer rounded border border-slate-300"
              value={form.primaryColor}
              onChange={(e) => set('primaryColor', e.target.value.toUpperCase())}
            />
            <input
              className="input font-mono"
              value={form.primaryColor}
              onChange={(e) => set('primaryColor', e.target.value)}
            />
          </div>
        </Field>
        <Field label={t('admin.fields.secondaryColor')} error={fe.secondaryColor}>
          <div className="flex gap-2">
            <input
              type="color"
              className="h-10 w-12 cursor-pointer rounded border border-slate-300"
              value={form.secondaryColor || '#F2A900'}
              onChange={(e) => set('secondaryColor', e.target.value.toUpperCase())}
            />
            <input
              className="input font-mono"
              value={form.secondaryColor}
              onChange={(e) => set('secondaryColor', e.target.value)}
            />
          </div>
        </Field>
        {TEXT_FIELDS.map((key) => (
          <Field key={key} label={t(`admin.fields.${key}`)} error={fe[key]}>
            <input
              className="input"
              type={key === 'email' ? 'email' : 'text'}
              placeholder={key === 'notificationEmail' ? 'avisos@empresa.com, ventas@empresa.com' : undefined}
              value={form[key]}
              onChange={(e) => set(key, e.target.value)}
            />
          </Field>
        ))}
        {company && (
          <Field
            label={t('companyMail.fromName')}
            error={fe.mailFromName}
            help={mail === null ? t('admin.fields.mailFromNameMissing') : t('admin.fields.mailFromNameHelp')}
          >
            <input
              className="input disabled:bg-slate-50"
              maxLength={150}
              disabled={!mail}
              placeholder={form.name}
              value={mailFromName}
              onChange={(e) => setMailFromName(e.target.value)}
            />
          </Field>
        )}
        <Field label={t('contacts.timezone')} error={fe.timezone}>
          <select className="input" value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>
            {(TIMEZONES.includes(form.timezone as (typeof TIMEZONES)[number]) ? TIMEZONES : [form.timezone, ...TIMEZONES]).map((z) => (
              <option key={z} value={z}>
                {z.replace('_', ' ')}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('admin.fields.defaultLocale')} error={fe.defaultLocale}>
          <select
            className="input"
            value={form.defaultLocale}
            onChange={(e) => set('defaultLocale', e.target.value as 'es' | 'en')}
          >
            <option value="en">{t('language.en')}</option>
            <option value="es">{t('language.es')}</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand"
            checked={form.isActive}
            onChange={(e) => set('isActive', e.target.checked)}
          />
          {t('admin.fields.isActive')}
        </label>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>
  )
}
