import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthContext'
import { ApiError, api, errorMessage } from '../lib/api'
import { chooseLanguage } from '../i18n'
import Field from '../components/Field'
import PasswordInput from '../components/PasswordInput'
import PageHeader from '../components/PageHeader'
import PasswordFields from '../components/PasswordFields'
import MySignatureCard from '../components/signatures/MySignatureCard'

/** Tarjeta con su propio formulario, error y aviso de guardado */
function Section({
  title,
  help,
  onSubmit,
  saving,
  error,
  done,
  children,
}: {
  title: string
  help?: string
  onSubmit: (e: FormEvent) => void
  saving: boolean
  error: unknown
  done: string | null
  children: ReactNode
}) {
  const { t } = useTranslation()
  const fe = error instanceof ApiError ? error.fieldErrors : {}
  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5" noValidate>
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {help && <p className="mt-1 text-sm text-slate-500">{help}</p>}
      </div>
      {error != null && Object.keys(fe).length === 0 && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage(error)}
        </div>
      )}
      {done && (
        <div role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          {done}
        </div>
      )}
      {children}
      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>
  )
}

function useSection() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [done, setDone] = useState<string | null>(null)
  async function run(action: () => Promise<string>) {
    setSaving(true)
    setError(null)
    setDone(null)
    try {
      setDone(await action())
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }
  const fe = error instanceof ApiError ? error.fieldErrors : {}
  return { saving, error, done, run, fe }
}

/**
 * Mi cuenta: nombre e idioma, correo (con la contraseña actual) y contraseña.
 * Al cambiar el correo o la contraseña se cierran las demás sesiones.
 */
export default function AccountPage() {
  const { t } = useTranslation()
  const { user, refresh } = useAuth()
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [locale, setLocale] = useState<'es' | 'en'>(user?.locale ?? 'en')
  const [email, setEmail] = useState(user?.email ?? '')
  const [emailPassword, setEmailPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const profile = useSection()
  const emailForm = useSection()
  const passwordForm = useSection()

  if (!user) return null

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t('account.title')} subtitle={user.email} />
      <div className="space-y-5">
        <Section
          title={t('account.profile')}
          saving={profile.saving}
          error={profile.error}
          done={profile.done}
          onSubmit={(e) => {
            e.preventDefault()
            profile.run(async () => {
              await api('/account/profile', { method: 'PATCH', body: { fullName, locale } })
              await refresh()
              chooseLanguage(locale)
              return t('account.saved')
            })
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.users.fullName')} error={profile.fe.fullName}>
              <input className="input" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
            <Field label={t('admin.users.locale')} error={profile.fe.locale}>
              <select className="input" value={locale} onChange={(e) => setLocale(e.target.value as 'es' | 'en')}>
                <option value="en">{t('language.en')}</option>
                <option value="es">{t('language.es')}</option>
              </select>
            </Field>
          </div>
        </Section>

        <Section
          title={t('account.email')}
          help={t('account.emailHelp')}
          saving={emailForm.saving}
          error={emailForm.error}
          done={emailForm.done}
          onSubmit={(e) => {
            e.preventDefault()
            emailForm.run(async () => {
              await api('/account/email', { method: 'PATCH', body: { email, currentPassword: emailPassword } })
              setEmailPassword('')
              await refresh()
              return t('account.emailSaved')
            })
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('account.newEmail')} error={emailForm.fe.email}>
              <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label={t('account.currentPassword')} error={emailForm.fe.currentPassword}>
              <PasswordInput
                className="input"
                autoComplete="current-password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
              />
            </Field>
          </div>
        </Section>

        <Section
          title={t('account.password')}
          help={t('account.passwordHelp')}
          saving={passwordForm.saving}
          error={passwordForm.error}
          done={passwordForm.done}
          onSubmit={(e) => {
            e.preventDefault()
            passwordForm.run(async () => {
              await api('/account/password', {
                method: 'PATCH',
                body: { currentPassword, password, passwordConfirmation: confirmation },
              })
              setCurrentPassword('')
              setPassword('')
              setConfirmation('')
              return t('account.passwordSaved')
            })
          }}
        >
          {/* Para que el gestor de contraseñas asocie el cambio a esta cuenta */}
          <input type="email" autoComplete="username" value={user.email} readOnly hidden />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('account.currentPassword')} error={passwordForm.fe.currentPassword} className="sm:col-span-2">
              <PasswordInput
                className="input"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </Field>
            <PasswordFields
              password={password}
              confirmation={confirmation}
              onPassword={setPassword}
              onConfirmation={setConfirmation}
              errors={passwordForm.fe}
              email={user.email}
            />
          </div>
        </Section>

        {/* Solo quien firma contratos y recibos por la empresa */}
        {user.role === 'company_admin' && <MySignatureCard />}
      </div>
    </div>
  )
}
