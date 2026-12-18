import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import PageHeader from '../../components/PageHeader'

interface Status {
  provider: string
  sendsRealEmail: boolean
  configured: boolean
  missing: string[]
  fromAddress: string | null
  fromName: string | null
  smtpHost?: string | null
  smtpPort?: number
}

/** Superadmin: proveedor de correo activo y botón para enviar un correo de prueba */
export default function EmailDeliveryPage() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    api<Status>('/admin/email-delivery').then(setStatus).catch(setError)
  }, [])

  async function sendTest() {
    setSending(true)
    setResult(null)
    try {
      const r = await api<{ to: string }>('/admin/email-delivery/test', { method: 'POST' })
      setResult({ ok: true, text: t('emailDelivery.sent', { to: r.to }) })
    } catch (err) {
      setResult({ ok: false, text: errorMessage(err) })
    } finally {
      setSending(false)
    }
  }

  const badge = !status
    ? null
    : status.configured
      ? { cls: 'bg-green-100 text-green-800', text: t('emailDelivery.configured') }
      : status.sendsRealEmail
        ? { cls: 'bg-amber-100 text-amber-800', text: t('emailDelivery.incomplete') }
        : { cls: 'bg-slate-200 text-slate-700', text: t('emailDelivery.notSending') }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t('emailDelivery.title')} subtitle={t('emailDelivery.subtitle')} />
      {error != null && (
        <div role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage(error)}
        </div>
      )}
      {status && (
        <div className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-slate-500">{t('emailDelivery.provider')}</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-sm">{status.provider}</span>
            {badge && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>{badge.text}</span>}
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-slate-500">{t('emailDelivery.from')}</dt>
            <dd>{status.fromAddress ? `${status.fromName ? `${status.fromName} ` : ''}<${status.fromAddress}>` : '—'}</dd>
            {status.provider === 'smtp' && (
              <>
                <dt className="text-slate-500">{t('emailDelivery.server')}</dt>
                <dd className="font-mono text-xs">{status.smtpHost ? `${status.smtpHost}:${status.smtpPort}` : '—'}</dd>
              </>
            )}
            {status.missing.length > 0 && (
              <>
                <dt className="text-slate-500">{t('emailDelivery.missing')}</dt>
                <dd className="font-mono text-xs text-amber-800">{status.missing.join(', ')}</dd>
              </>
            )}
          </dl>
          {!status.sendsRealEmail && <p className="text-sm text-slate-600">{t('emailDelivery.howTo')}</p>}
          {result && (
            <div
              role={result.ok ? 'status' : 'alert'}
              className={`rounded-lg px-3 py-2 text-sm ${result.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}
            >
              {result.text}
            </div>
          )}
          <div className="flex justify-end">
            <button type="button" className="btn-primary" onClick={sendTest} disabled={sending}>
              {sending ? t('emailDelivery.sending') : t('emailDelivery.sendTest')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
