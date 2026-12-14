import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Company, ContactRequest, ContactStatus } from '../../lib/types'
import { useAuth } from '../../auth/AuthContext'
import { waLink } from '../../lib/whatsapp'
import PageHeader from '../../components/PageHeader'

const STATUSES: ContactStatus[] = ['new', 'contacted', 'closed']
const COLORS: Record<ContactStatus, string> = {
  new: 'bg-amber-100 text-amber-800',
  contacted: 'bg-sky-100 text-sky-800',
  closed: 'bg-slate-100 text-slate-600',
}

export default function ContactsPage() {
  const { t, i18n } = useTranslation()
  const { company } = useAuth()
  const [contacts, setContacts] = useState<ContactRequest[]>([])
  const [status, setStatus] = useState<string>('')
  const [source, setSource] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      if (status) qs.set('status', status)
      if (source) qs.set('source', source)
      setContacts(await api<ContactRequest[]>(`/contacts${qs.size ? `?${qs}` : ''}`))
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [status, source])

  useEffect(() => {
    load()
  }, [load])

  async function changeStatus(contact: ContactRequest, next: ContactStatus) {
    try {
      const updated = await api<ContactRequest>(`/contacts/${contact.id}/status`, {
        method: 'POST',
        body: { status: next },
      })
      setContacts((list) =>
        status && status !== next ? list.filter((c) => c.id !== contact.id) : list.map((c) => (c.id === contact.id ? updated : c))
      )
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const dateFmt = new Intl.DateTimeFormat(i18n.resolvedLanguage === 'en' ? 'en-US' : 'es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return (
    <div>
      <PageHeader title={t('contacts.title')} subtitle={t('contacts.subtitle')} />

      <NotificationEmail />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {['', ...STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1 text-sm ${
              status === s ? 'bg-brand text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {s ? t(`contacts.status.${s}`) : t('contacts.all')}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-600">
          {t('contacts.sourceLabel')}
          <select className="input w-auto py-1 text-sm" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">{t('contacts.sources.all')}</option>
            <option value="quote_form">{t('contacts.sources.quote_form')}</option>
            <option value="chat_widget">{t('contacts.sources.chat_widget')}</option>
          </select>
        </label>
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && contacts.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : contacts.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{t('contacts.empty')}</div>
      ) : (
        <div className="space-y-3">
          {contacts.map((c) => (
            <article key={c.id} className="card p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COLORS[c.status]}`}>
                      {t(`contacts.status.${c.status}`)}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${c.source === 'chat_widget' ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-600'}`}>
                      {c.source === 'chat_widget' ? '💬 ' : '📝 '}
                      {t(`contacts.sources.${c.source}`)}
                    </span>
                    <span className="text-xs uppercase text-slate-400">{c.locale}</span>
                  </div>
                  <p className="text-xs text-slate-500">{dateFmt.format(new Date(c.createdAt))}</p>
                </div>
                <select
                  className="input w-auto py-1.5 text-sm"
                  value={c.status}
                  aria-label={t('estimates.changeStatus')}
                  onChange={(e) => changeStatus(c, e.target.value as ContactStatus)}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t(`contacts.status.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              {c.subject && (
                <p className="mt-2 text-sm font-medium text-slate-900">
                  <span className="font-normal text-slate-500">{t('contacts.subject')}:</span> {c.subject}
                </p>
              )}
              {c.interest && (
                <p className="mt-2 text-sm">
                  <span className="text-slate-500">{t('contacts.interest')}:</span> {c.interest}
                </p>
              )}
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{c.message}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <a href={`mailto:${c.email}`} className="btn-secondary px-3 py-1.5">
                  ✉️ {c.email}
                </a>
                {c.phone && (
                  <>
                    <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className="btn-secondary px-3 py-1.5">
                      📞 {c.phone}
                    </a>
                    <a
                      href={waLink(c.phone, t('contacts.greeting', { name: c.name, company: company?.name ?? '' }))}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center rounded-lg bg-[#25D366] px-3 py-1.5 font-semibold text-white hover:brightness-95"
                    >
                      {t('contacts.whatsapp')}
                    </a>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function NotificationEmail() {
  const { t } = useTranslation()
  const { company, refresh } = useAuth()
  const [value, setValue] = useState(company?.notificationEmail ?? '')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setValue(company?.notificationEmail ?? ''), [company?.notificationEmail])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(false)
    try {
      await api<Company>('/company/settings', { method: 'PATCH', body: { notificationEmail: value.trim() || null } })
      await refresh()
      setNotice(true)
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422 ? Object.values(err.fieldErrors)[0] : errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const effective = value.trim() || company?.email
  return (
    <form onSubmit={handleSubmit} className="card mb-5 p-4">
      <p className="font-semibold text-slate-900">{t('contacts.notifyTitle')}</p>
      <p className="mb-3 text-sm text-slate-500">{t('contacts.notifyHelp')}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          className="input sm:max-w-sm"
          placeholder={company?.email ?? 'correo@empresa.com'}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setNotice(false)
          }}
        />
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
        {notice && <span className="self-center text-sm text-emerald-700">✓ {t('doc.saved')}</span>}
      </div>
      {!effective && <p className="mt-2 text-sm text-amber-700">⚠️ {t('contacts.notifyNone')}</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  )
}
