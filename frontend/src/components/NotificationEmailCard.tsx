import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../lib/api'
import type { Company } from '../lib/types'
import { useAuth } from '../auth/AuthContext'

/** Zonas horarias más usadas por las empresas (se puede escribir otra en la ficha del superadmin) */
export const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Puerto_Rico',
  'America/Lima',
  'America/Bogota',
  'America/Mexico_City',
  'Europe/Madrid',
] as const

/** Lista "a@x.com, b@y.com" (como la normaliza el backend) */
export const splitEmails = (value: string | null | undefined) =>
  (value ?? '')
    .split(/[,;]/)
    .map((e) => e.trim())
    .filter(Boolean)

/** A dónde llegan los avisos: el correo de avisos o, si no hay, el de la empresa */
export function notificationTargets(company: Pick<Company, 'notificationEmail' | 'email'> | null | undefined) {
  const list = splitEmails(company?.notificationEmail)
  return list.length ? list : splitEmails(company?.email)
}

/**
 * Correo(s) de avisos de la empresa: el mismo dato se edita en Contactos,
 * en Página pública y en la ficha de empresa del superadmin.
 */
export default function NotificationEmailCard({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const { company, refresh } = useAuth()
  const [value, setValue] = useState(company?.notificationEmail ?? '')
  const [timezone, setTimezone] = useState(company?.timezone ?? 'America/New_York')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setValue(company?.notificationEmail ?? ''), [company?.notificationEmail])
  useEffect(() => setTimezone(company?.timezone ?? 'America/New_York'), [company?.timezone])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    e.stopPropagation()
    setSaving(true)
    setError(null)
    setNotice(false)
    try {
      await api<Company>('/company/settings', {
        method: 'PATCH',
        body: { notificationEmail: value.trim() || null, timezone },
      })
      await refresh()
      setNotice(true)
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422 ? Object.values(err.fieldErrors)[0] : errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const typed = splitEmails(value)
  const targets = typed.length ? typed : splitEmails(company?.email)
  const zones = TIMEZONES.includes(timezone as (typeof TIMEZONES)[number]) ? TIMEZONES : [timezone, ...TIMEZONES]
  return (
    <form onSubmit={handleSubmit} className={`card p-4 ${className}`}>
      <p className="font-semibold text-slate-900">✉️ {t('contacts.notifyTitle')}</p>
      <p className="mb-3 text-sm text-slate-500">{t('contacts.notifyHelp')}</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label className="label" htmlFor="notify-emails">
            {t('contacts.notifyEmails')}
          </label>
          <input
            id="notify-emails"
            type="text"
            inputMode="email"
            autoComplete="off"
            className="input"
            placeholder="avisos@empresa.com, ventas@empresa.com"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setNotice(false)
            }}
          />
          <p className="mt-1 text-xs text-slate-500">{t('contacts.notifyMulti')}</p>
        </div>
        <div>
          <label className="label" htmlFor="notify-tz">
            {t('contacts.timezone')}
          </label>
          <select id="notify-tz" className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
        {notice && <span className="text-sm text-emerald-700">✓ {t('doc.saved')}</span>}
        {targets.length > 0 && !error && (
          <span className="text-sm text-slate-600">
            {t('contacts.notifyTo')} <strong>{targets.join(', ')}</strong>
            {!typed.length && ` (${t('contacts.notifyFallback')})`}
          </span>
        )}
      </div>
      {!targets.length && <p className="mt-2 text-sm text-amber-700">⚠️ {t('contacts.notifyNone')}</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  )
}

/** Aviso visible en el panel cuando no hay a dónde enviar los mensajes */
export function NotificationEmailWarning({ link = true }: { link?: boolean }) {
  const { t } = useTranslation()
  const { company } = useAuth()
  if (!company || notificationTargets(company).length) return null
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <span className="text-lg">⚠️</span>
      <span className="flex-1 font-medium">{t('contacts.notifyWarning')}</span>
      {link && (
        <a href="/contacts#notify" className="btn-secondary px-3 py-1.5">
          {t('contacts.notifyConfigure')}
        </a>
      )}
    </div>
  )
}
