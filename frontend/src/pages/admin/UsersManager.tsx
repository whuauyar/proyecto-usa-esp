import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, api, errorMessage } from '../../lib/api'
import type { User } from '../../lib/types'
import { useAuth } from '../../auth/AuthContext'
import Field from '../../components/Field'
import Modal from '../../components/Modal'
import PasswordFields, { GeneratedPassword } from '../../components/PasswordFields'

type FormState = {
  fullName: string
  email: string
  locale: 'es' | 'en'
  isActive: boolean
  password: string
  passwordConfirmation: string
  generatePassword: boolean
  /** Enviar la contraseña temporal por correo a la persona */
  sendEmail: boolean
}

const empty = (): FormState => ({
  fullName: '',
  email: '',
  locale: 'en',
  isActive: true,
  password: '',
  passwordConfirmation: '',
  generatePassword: true,
  sendEmail: true,
})

/** Correo de la empresa con el que se avisa a sus administradores */
export interface SenderMail {
  canSend: boolean
  from: string | null
}

/** Casilla "enviarla por correo" + aviso de que es temporal */
function SendByEmail({
  checked,
  mail,
  onChange,
}: {
  checked: boolean
  mail?: SenderMail | null
  onChange: (value: boolean) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-1 sm:col-span-2">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-brand"
          checked={checked}
          disabled={mail?.canSend === false}
          onChange={(e) => onChange(e.target.checked)}
        />
        {t('password.sendByEmail')}
      </label>
      {mail?.canSend === false && <p className="text-xs text-amber-800">{t('password.noCompanyMail')}</p>}
      {mail?.from && <p className="text-xs text-slate-500">{t('password.sentFrom', { email: mail.from })}</p>}
      <p className="text-xs text-slate-500">{t('password.temporaryHelp')}</p>
    </div>
  )
}

/** Elegir entre escribir la contraseña o generarla */
function PasswordChoice({
  generate,
  onGenerate,
}: {
  generate: boolean
  onGenerate: (value: boolean) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-4 text-sm sm:col-span-2">
      <label className="flex items-center gap-2">
        <input type="radio" className="accent-brand" checked={generate} onChange={() => onGenerate(true)} />
        {t('password.generate')}
      </label>
      <label className="flex items-center gap-2">
        <input type="radio" className="accent-brand" checked={!generate} onChange={() => onGenerate(false)} />
        {t('password.typeIt')}
      </label>
    </div>
  )
}

/**
 * Gestión de cuentas por el superadmin: admins de una empresa o superadmins.
 * Editar nombre/correo/idioma, establecer contraseña (escrita o generada, que se
 * muestra una sola vez), activar/desactivar y eliminar.
 */
export default function UsersManager({
  base,
  emptyText,
  newLabel,
  mail,
}: {
  base: string
  emptyText: string
  newLabel?: string
  /** Solo en los admins de una empresa: sin correo configurado no se puede enviar la contraseña */
  mail?: SenderMail | null
}) {
  const { t } = useTranslation()
  const { user: me } = useAuth()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [form, setForm] = useState<FormState>(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [passwordFor, setPasswordFor] = useState<User | null>(null)
  const [generated, setGenerated] = useState<{ user: string; value: string } | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const wantsEmail = form.sendEmail && mail?.canSend !== false

  /** Resultado del envío por correo, si se pidió */
  function reportEmail(requested: boolean, sent: boolean | undefined, email: string) {
    if (!requested) return setNotice(null)
    setNotice(
      sent
        ? { ok: true, text: t('password.emailSent', { email }) }
        : { ok: false, text: t('password.emailFailed', { email }) }
    )
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setUsers(await api<User[]>(base))
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [base])

  useEffect(() => {
    load()
  }, [load])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  function startNew() {
    setForm(empty())
    setError(null)
    setEditing('new')
  }

  function startEdit(user: User) {
    setForm({ ...empty(), fullName: user.fullName, email: user.email, locale: user.locale, isActive: user.isActive })
    setError(null)
    setEditing(user)
  }

  function startPassword(user: User) {
    setForm({ ...empty(), generatePassword: false })
    setError(null)
    setPasswordFor(user)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (editing === 'new') {
        const body: Record<string, unknown> = {
          fullName: form.fullName,
          email: form.email,
          locale: form.locale,
          isActive: form.isActive,
        }
        if (form.generatePassword) body.generatePassword = true
        else Object.assign(body, { password: form.password, passwordConfirmation: form.passwordConfirmation })
        if (wantsEmail) body.sendEmail = true
        const result = await api<{ user: User; generatedPassword: string | null; emailSent?: boolean }>(base, {
          method: 'POST',
          body,
        })
        reportEmail(wantsEmail, result.emailSent, result.user.email)
        if (result.generatedPassword) setGenerated({ user: result.user.email, value: result.generatedPassword })
      } else if (editing) {
        await api(`${base}/${editing.id}`, {
          method: 'PATCH',
          body: { fullName: form.fullName, email: form.email, locale: form.locale, isActive: form.isActive },
        })
      }
      setEditing(null)
      await load()
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  async function handleSetPassword(event: FormEvent) {
    event.preventDefault()
    if (!passwordFor) return
    setSaving(true)
    setError(null)
    try {
      const own = passwordFor.id === me?.id
      const sendEmail = wantsEmail && !own
      const body = {
        ...(form.generatePassword
          ? { generate: true }
          : { password: form.password, passwordConfirmation: form.passwordConfirmation }),
        ...(sendEmail ? { sendEmail: true } : {}),
      }
      const result = await api<{ generatedPassword: string | null; emailSent?: boolean }>(
        `${base}/${passwordFor.id}/password`,
        { method: 'POST', body }
      )
      reportEmail(sendEmail, result.emailSent, passwordFor.email)
      if (result.generatedPassword) setGenerated({ user: passwordFor.email, value: result.generatedPassword })
      setPasswordFor(null)
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(user: User) {
    setError(null)
    try {
      await api(`${base}/${user.id}`, { method: 'PATCH', body: { isActive: !user.isActive } })
      await load()
    } catch (err) {
      setError(err)
    }
  }

  async function handleDelete(user: User) {
    if (!window.confirm(t('admin.users.confirmDelete', { name: user.fullName }))) return
    setError(null)
    try {
      await api(`${base}/${user.id}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      setError(err)
    }
  }

  const fe = error instanceof ApiError ? error.fieldErrors : {}
  const generalError = error != null && Object.keys(fe).length === 0

  return (
    <div className="space-y-4">
      {notice && !editing && !passwordFor && (
        <div
          role="status"
          className={`rounded-lg px-3 py-2 text-sm ${notice.ok ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}
        >
          {notice.text}
        </div>
      )}
      {generalError && !editing && !passwordFor && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage(error)}
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-lg bg-slate-50 p-4" noValidate>
          {generalError && (
            <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage(error)}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.users.fullName')} error={fe.fullName}>
              <input className="input" value={form.fullName} onChange={(e) => set('fullName', e.target.value)} />
            </Field>
            <Field
              label={t('admin.users.email')}
              error={fe.email}
              help={editing !== 'new' ? t('admin.users.emailHelpEdit') : undefined}
            >
              <input
                className="input"
                type="email"
                autoComplete="off"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </Field>
            <Field label={t('admin.users.locale')} error={fe.locale}>
              <select
                className="input"
                value={form.locale}
                onChange={(e) => set('locale', e.target.value as 'es' | 'en')}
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
                disabled={editing !== 'new' && editing.id === me?.id}
                onChange={(e) => set('isActive', e.target.checked)}
              />
              {t('admin.users.isActive')}
            </label>
            {editing === 'new' && (
              <>
                <PasswordChoice generate={form.generatePassword} onGenerate={(v) => set('generatePassword', v)} />
                {!form.generatePassword && (
                  <PasswordFields
                    password={form.password}
                    confirmation={form.passwordConfirmation}
                    onPassword={(v) => set('password', v)}
                    onConfirmation={(v) => set('passwordConfirmation', v)}
                    errors={fe}
                    email={form.email}
                    label={t('admin.users.password')}
                  />
                )}
                <SendByEmail checked={wantsEmail} mail={mail} onChange={(v) => set('sendEmail', v)} />
              </>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex justify-end">
          <button type="button" className="btn-primary" onClick={startNew}>
            + {newLabel ?? t('admin.users.new')}
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : users.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          {emptyText}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {users.map((user) => {
            const isMe = user.id === me?.id
            return (
              <li key={user.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold">
                  {user.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">
                    {user.fullName}
                    {isMe && <span className="ml-2 text-xs font-normal text-slate-500">({t('admin.users.you')})</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {user.email} · {user.locale.toUpperCase()} ·{' '}
                    <span className={user.isActive ? 'text-green-700' : 'text-red-600'}>
                      {user.isActive ? t('common.active') : t('common.inactive')}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => startEdit(user)}>
                    {t('common.edit')}
                  </button>
                  <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => startPassword(user)}>
                    {t('admin.users.setPassword')}
                  </button>
                  {!isMe && (
                    <>
                      <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => toggleActive(user)}>
                        {user.isActive ? t('admin.users.deactivate') : t('admin.users.activate')}
                      </button>
                      <button type="button" className="btn-danger px-3 py-1.5" onClick={() => handleDelete(user)}>
                        {t('common.delete')}
                      </button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {passwordFor && (
        <Modal title={t('admin.users.setPasswordFor', { name: passwordFor.fullName })} onClose={() => setPasswordFor(null)}>
          <form onSubmit={handleSetPassword} className="space-y-4" noValidate>
            {generalError && (
              <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {errorMessage(error)}
              </div>
            )}
            <PasswordChoice generate={form.generatePassword} onGenerate={(v) => set('generatePassword', v)} />
            {!form.generatePassword && (
              <PasswordFields
                password={form.password}
                confirmation={form.passwordConfirmation}
                onPassword={(v) => set('password', v)}
                onConfirmation={(v) => set('passwordConfirmation', v)}
                errors={fe}
                email={passwordFor.email}
              />
            )}
            {passwordFor.id !== me?.id && (
              <SendByEmail checked={wantsEmail} mail={mail} onChange={(v) => set('sendEmail', v)} />
            )}
            <p className="text-xs text-slate-500">{t('admin.users.setPasswordHelp')}</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary" onClick={() => setPasswordFor(null)}>
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? t('common.saving') : t('admin.users.setPassword')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {generated && (
        <Modal title={t('password.generatedFor', { email: generated.user })} onClose={() => setGenerated(null)}>
          <GeneratedPassword value={generated.value} onDone={() => setGenerated(null)} />
        </Modal>
      )}
    </div>
  )
}
