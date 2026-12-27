import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../lib/api'
import { isMicrosoftPersonal, PROVIDERS, providerFor, providerOfHost } from '../lib/mailProviders'
import type { ProviderKey } from '../lib/mailProviders'
import Field from './Field'
import PasswordInput from './PasswordInput'

interface Settings {
  fromAddress: string
  fromName: string | null
  /** null en las cuentas guardadas antes de recordar la elección */
  provider: ProviderKey | null
  host: string
  port: number
  username: string
  hasPassword: boolean
}
interface Response {
  companyName: string
  settings: Settings | null
}

const emptyForm = {
  fromAddress: '',
  fromName: '',
  provider: 'gmail' as ProviderKey,
  host: '',
  port: 587,
  username: '',
  password: '',
}

function toForm(settings: Settings | null) {
  if (!settings) return emptyForm
  // Con un usuario distinto del remitente, los datos no son los de un proveedor conocido
  const guessed =
    settings.username === settings.fromAddress ? providerOfHost(settings.host, settings.port) : 'other'
  return {
    fromAddress: settings.fromAddress,
    fromName: settings.fromName ?? '',
    provider: settings.provider ?? guessed,
    host: settings.host,
    port: settings.port,
    username: settings.username,
    password: '',
  }
}

/** Cuenta de correo con la que una empresa envía sus documentos y avisos */
export default function CompanyMailEditor({ basePath }: { basePath: string }) {
  const { t } = useTranslation()
  const [data, setData] = useState<Response | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'save' | 'test' | 'remove' | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    api<Response>(basePath)
      .then((r) => {
        setData(r)
        setForm(toForm(r.settings))
      })
      .catch((err) => setLoadError(errorMessage(err)))
  }, [basePath])

  if (loadError) return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>
  if (!data) return <p className="text-slate-500">{t('common.loading')}</p>

  const saved = data.settings
  const microsoft = isMicrosoftPersonal(form.fromAddress)
  const preset = form.provider === 'other' ? null : PROVIDERS[form.provider]
  const other = !preset
  const server = !preset
    ? { host: form.host.trim().toLowerCase(), port: form.port, username: form.username.trim() }
    : { host: preset.host, port: preset.port, username: form.fromAddress.trim().toLowerCase() }
  // La contraseña guardada solo sirve para la misma cuenta y servidor
  const keepsPassword =
    saved !== null &&
    saved.hasPassword &&
    saved.host === server.host &&
    saved.port === server.port &&
    saved.username === server.username
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(saved))

  function change(values: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...values }))
    setErrors({})
    setNotice(null)
  }

  /** Lanza la acción y muestra el motivo real si el servidor de correo la rechaza */
  async function run(action: 'save' | 'test' | 'remove', work: () => Promise<string>) {
    setBusy(action)
    setErrors({})
    setNotice(null)
    try {
      setNotice({ ok: true, text: await work() })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'E_VALIDATION_ERROR') setErrors(err.fieldErrors)
      else if (err instanceof ApiError && ['E_SMTP_AUTH', 'E_SMTP_FAILED'].includes(err.code))
        setNotice({
          ok: false,
          text: `${t(err.code === 'E_SMTP_AUTH' ? 'companyMail.authFailed' : 'companyMail.connectionFailed')} ${err.message}`,
        })
      else setNotice({ ok: false, text: errorMessage(err) })
    } finally {
      setBusy(null)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    run('save', async () => {
      const r = await api<Response>(basePath, {
        method: 'PUT',
        body: {
          fromAddress: form.fromAddress,
          fromName: form.fromName.trim() || null,
          provider: form.provider,
          ...server,
          password: form.password || null,
        },
      })
      setData(r)
      setForm(toForm(r.settings))
      return t('companyMail.saved')
    })
  }

  const sendTest = () =>
    run('test', async () => {
      const r = await api<{ to: string }>(`${basePath}/test`, { method: 'POST' })
      return t('companyMail.sent', { to: r.to })
    })

  function remove() {
    if (!window.confirm(t('companyMail.confirmRemove'))) return
    run('remove', async () => {
      const r = await api<Response>(basePath, { method: 'DELETE' })
      setData(r)
      setForm(emptyForm)
      return t('companyMail.removed')
    })
  }

  const status = !saved
    ? { cls: 'bg-amber-100 text-amber-800', text: t('companyMail.notConfigured') }
    : saved.hasPassword
      ? { cls: 'bg-green-100 text-green-800', text: t('companyMail.configured') }
      : { cls: 'bg-amber-100 text-amber-800', text: t('companyMail.passwordNeeded') }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.cls}`}>{status.text}</span>
        <span className="min-w-0 break-words text-slate-700">
          {saved ? `${saved.fromName || data.companyName} <${saved.fromAddress}>` : t('companyMail.notConfiguredHelp')}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('companyMail.fromAddress')} error={errors.fromAddress}>
          <input
            type="email"
            required
            className="input"
            autoComplete="off"
            value={form.fromAddress}
            onChange={(e) => {
              const detected = other ? null : providerFor(e.target.value)
              change({ fromAddress: e.target.value, ...(detected ? { provider: detected } : {}) })
            }}
          />
        </Field>
        <Field label={t('companyMail.fromName')} error={errors.fromName}>
          <input
            className="input"
            maxLength={150}
            placeholder={data.companyName}
            value={form.fromName}
            onChange={(e) => change({ fromName: e.target.value })}
          />
        </Field>
        <Field label={t('companyMail.provider')}>
          <select
            className="input"
            value={form.provider}
            // Al pasar a "Otro" se parte de los datos que ya se veían
            onChange={(e) => change({ ...server, provider: e.target.value as ProviderKey })}
          >
            {(Object.keys(PROVIDERS) as (keyof typeof PROVIDERS)[]).map((key) => (
              <option key={key} value={key}>
                {PROVIDERS[key].label}
              </option>
            ))}
            <option value="other">{t('companyMail.other')}</option>
          </select>
        </Field>
        <Field
          label={t('companyMail.password')}
          error={errors.password}
          help={keepsPassword ? t('companyMail.passwordKeep') : undefined}
        >
          <PasswordInput
            className="input"
            autoComplete="new-password"
            required={!keepsPassword}
            placeholder={keepsPassword ? '••••••••••••' : ''}
            value={form.password}
            onChange={(e) => change({ password: e.target.value })}
          />
        </Field>
        <Field label={t('companyMail.host')} error={errors.host}>
          <input
            required
            disabled={!other}
            className="input disabled:bg-slate-50 disabled:text-slate-600"
            placeholder="smtp.example.com"
            value={other ? form.host : server.host}
            onChange={(e) => change({ host: e.target.value })}
          />
        </Field>
        <Field label={t('companyMail.port')} error={errors.port}>
          <select
            disabled={!other}
            className="input disabled:bg-slate-50 disabled:text-slate-600"
            value={server.port}
            onChange={(e) => change({ port: Number(e.target.value) })}
          >
            <option value={587}>587 (STARTTLS)</option>
            <option value={465}>465 (TLS)</option>
            <option value={2525}>2525 (STARTTLS)</option>
          </select>
        </Field>
        <Field label={t('companyMail.username')} error={errors.username}>
          <input
            required
            disabled={!other}
            className="input disabled:bg-slate-50 disabled:text-slate-600"
            autoComplete="off"
            value={other ? form.username : server.username}
            onChange={(e) => change({ username: e.target.value })}
          />
        </Field>
      </div>

      {microsoft ? (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {t('validation.microsoftPersonal')}
        </p>
      ) : form.provider === 'gmail' ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          {t('companyMail.gmailHelp')}{' '}
          <a
            href="https://myaccount.google.com/apppasswords"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-brand underline"
          >
            {t('companyMail.gmailLink')}
          </a>
        </p>
      ) : (
        !other && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{t('companyMail.appPasswordHelp')}</p>
      )}

      {notice && (
        <div
          role={notice.ok ? 'status' : 'alert'}
          className={`break-words rounded-lg px-3 py-2 text-sm ${notice.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}
        >
          {notice.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {saved && (
          <>
            <button type="button" className="btn-danger mr-auto" onClick={remove} disabled={busy !== null}>
              {t('companyMail.remove')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={sendTest}
              disabled={busy !== null || dirty || !saved.hasPassword}
              title={dirty ? t('companyMail.saveFirst') : undefined}
            >
              {busy === 'test' ? t('companyMail.sending') : t('companyMail.sendTest')}
            </button>
          </>
        )}
        <button type="submit" className="btn-primary" disabled={busy !== null || microsoft}>
          {busy === 'save' ? t('companyMail.checking') : t('common.save')}
        </button>
      </div>
    </form>
  )
}
