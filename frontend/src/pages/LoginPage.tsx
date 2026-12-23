import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { homePathFor, useAuth } from '../auth/AuthContext'
import { ApiError, errorMessage } from '../lib/api'
import LanguageSwitcher from '../components/LanguageSwitcher'
import Field from '../components/Field'

export default function LoginPage() {
  const { t } = useTranslation()
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // El correo con la contraseña temporal enlaza a /login?email=…
  const [email, setEmail] = useState(() => params.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<unknown>(null)

  if (!loading && user) return <Navigate to={homePathFor(user)} replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const session = await login(email, password)
      navigate(homePathFor(session.user), { replace: true })
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {}
  const hasFieldErrors = Object.keys(fieldErrors).length > 0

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
            <h1 className="text-xl font-semibold text-slate-900">{t('auth.title')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('auth.subtitle')}</p>
          </div>

          {params.has('restored') && error == null && (
            <div role="status" className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
              {t('backup.restoredLogin')}
            </div>
          )}

          {error != null && !hasFieldErrors && (
            <div role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage(error)}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Field label={t('auth.email')} error={fieldErrors.email}>
              <input
                type="email"
                autoComplete="username"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <div>
            <Field label={t('auth.password')} error={fieldErrors.password}>
              <input
                type="password"
                autoComplete="current-password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            <p className="mt-1.5 text-right text-sm">
              <Link to="/forgot-password" className="font-medium text-brand hover:underline">
                {t('auth.forgot')}
              </Link>
            </p>
            </div>
            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? t('auth.submitting') : t('auth.submit')}
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-400">{t('app.tagline')}</p>
        </div>
      </div>
    </div>
  )
}
