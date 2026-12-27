import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, api, errorMessage } from '../lib/api'
import { isEmail } from '../lib/email'
import LanguageSwitcher from '../components/LanguageSwitcher'
import Field from '../components/Field'
import PasswordInput from '../components/PasswordInput'
import PasswordFields from '../components/PasswordFields'
import { homePathFor, useAuth } from '../auth/AuthContext'

/** Marco común de las pantallas sin sesión (como el login) */
function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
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
            {footer ?? (
              <Link to="/login" className="font-medium text-brand hover:underline">
                {t('recovery.backToLogin')}
              </Link>
            )}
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
    if (!isEmail(email)) {
      setError(new ApiError(422, [{ code: 'E_VALIDATION_ERROR', message: '', field: 'email', rule: 'email' }]))
      return
    }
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
        <div className="space-y-4">
          <div role="status" className="rounded-lg bg-green-50 px-3 py-3 text-sm text-green-800">
            {t('recovery.sent')}
          </div>
          <Link to={`/login?email=${encodeURIComponent(email)}`} className="btn-primary w-full">
            {t('recovery.goToLogin')}
          </Link>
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

/**
 * /reset-password: contraseña temporal del correo + contraseña definitiva.
 * (Acepta ?token=… por compatibilidad con los enlaces antiguos.)
 */
export function ResetPasswordPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const [token, setToken] = useState(() => params.get('token') ?? '')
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
        body: { token: token.trim(), password, passwordConfirmation: confirmation },
      })
      setDone(true)
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  const fe = error instanceof ApiError ? error.fieldErrors : {}
  const invalid = error instanceof ApiError && error.code === 'E_RESET_TOKEN_INVALID'

  return (
    <AuthCard title={t('recovery.resetTitle')} subtitle={done ? undefined : t('recovery.resetSubtitle')}>
      {done ? (
        <div className="space-y-4">
          <div role="status" className="rounded-lg bg-green-50 px-3 py-3 text-sm text-green-800">
            {t('recovery.done')}
          </div>
          <Link to="/login" className="btn-primary w-full">
            {t('auth.submit')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error != null && Object.keys(fe).length === 0 && (
            <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage(error)}
              {invalid && (
                <>
                  {' '}
                  <Link to="/forgot-password" className="font-medium underline">
                    {t('recovery.askAgain')}
                  </Link>
                </>
              )}
            </div>
          )}
          <Field label={t('recovery.temporaryPassword')} error={fe.token}>
            <input
              type="text"
              autoComplete="one-time-code"
              spellCheck={false}
              className="input font-mono"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </Field>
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

/**
 * /change-password: quien entró con una contraseña temporal elige la definitiva
 * antes de usar la aplicación (el backend bloquea lo demás hasta entonces).
 */
export function ChangePasswordRequiredPage() {
  const { t } = useTranslation()
  const { user, loading, refresh, logout } = useAuth()
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<unknown>(null)

  if (loading) return <p className="p-8 text-center text-slate-500">{t('common.loading')}</p>
  if (!user) return <Navigate to="/login" replace />
  if (!user.mustChangePassword) return <Navigate to={homePathFor(user)} replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api('/account/password', {
        method: 'PATCH',
        body: { currentPassword: current, password, passwordConfirmation: confirmation },
      })
      await refresh()
      // refresh() actualiza la sesión; el Navigate de arriba lleva al inicio
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  const fe = error instanceof ApiError ? error.fieldErrors : {}
  return (
    <AuthCard
      title={t('recovery.requiredTitle')}
      subtitle={t('recovery.requiredSubtitle')}
      footer={
        <button type="button" onClick={handleLogout} className="font-medium text-brand hover:underline">
          {t('recovery.signOut')}
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error != null && Object.keys(fe).length === 0 && (
          <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMessage(error)}
          </div>
        )}
        <p className="text-sm text-slate-600">{user.email}</p>
        <Field label={t('recovery.currentTemporary')} error={fe.currentPassword}>
          <PasswordInput
            autoComplete="current-password"
            className="input"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            required
          />
        </Field>
        <PasswordFields
          password={password}
          confirmation={confirmation}
          onPassword={setPassword}
          onConfirmation={setConfirmation}
          errors={fe}
          email={user.email}
        />
        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? t('common.saving') : t('recovery.resetSubmit')}
        </button>
      </form>
    </AuthCard>
  )
}
