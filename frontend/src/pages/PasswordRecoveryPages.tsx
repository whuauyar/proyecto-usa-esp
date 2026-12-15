import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, api, errorMessage } from '../lib/api'
import LanguageSwitcher from '../components/LanguageSwitcher'
import Field from '../components/Field'
import PasswordFields from '../components/PasswordFields'

/** Marco común de las pantallas sin sesión (como el login) */
function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-brand/10 via-slate-50 to-brand-2/10">
      <div className="flex justify-end p-4">
        <LanguageSwitcher />
      </div>
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="card w-full max-w-sm p-6 sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white">
              ✦
            </div>
            <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {children}
          <p className="mt-6 text-center text-sm">
            <Link to="/login" className="font-medium text-brand hover:underline">
              {t('recovery.backToLogin')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

/** /forgot-password: pide el correo; la respuesta es siempre la misma */
export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email } })
      setSent(true)
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  const fe = error instanceof ApiError ? error.fieldErrors : {}
  return (
    <AuthCard title={t('recovery.forgotTitle')} subtitle={sent ? undefined : t('recovery.forgotSubtitle')}>
      {sent ? (
        <div role="status" className="rounded-lg bg-green-50 px-3 py-3 text-sm text-green-800">
          {t('recovery.sent')}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error != null && Object.keys(fe).length === 0 && (
            <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage(error)}
            </div>
          )}
          <Field label={t('auth.email')} error={fe.email}>
            <input
              type="email"
              autoComplete="username"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? t('common.saving') : t('recovery.sendLink')}
          </button>
        </form>
      )}
    </AuthCard>
  )
}

/** /reset-password?token=…: nueva contraseña + confirmación */
export function ResetPasswordPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: { token, password, passwordConfirmation: confirmation },
      })
      setDone(true)
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  const fe = error instanceof ApiError ? error.fieldErrors : {}
  const invalid = !token || (error instanceof ApiError && error.code === 'E_RESET_TOKEN_INVALID')

  return (
    <AuthCard title={t('recovery.resetTitle')}>
      {done ? (
        <div className="space-y-4">
          <div role="status" className="rounded-lg bg-green-50 px-3 py-3 text-sm text-green-800">
            {t('recovery.done')}
          </div>
          <Link to="/login" className="btn-primary w-full">
            {t('auth.submit')}
          </Link>
        </div>
      ) : invalid ? (
        <div className="space-y-4">
          <div role="alert" className="rounded-lg bg-red-50 px-3 py-3 text-sm text-red-700">
            {t('errors.E_RESET_TOKEN_INVALID')}
          </div>
          <Link to="/forgot-password" className="btn-primary w-full">
            {t('recovery.askAgain')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error != null && Object.keys(fe).length === 0 && (
            <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage(error)}
            </div>
          )}
          <PasswordFields
            password={password}
            confirmation={confirmation}
            onPassword={setPassword}
            onConfirmation={setConfirmation}
            errors={fe}
          />
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? t('common.saving') : t('recovery.resetSubmit')}
          </button>
        </form>
      )}
    </AuthCard>
  )
}
