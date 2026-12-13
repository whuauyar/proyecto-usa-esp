import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, api, errorMessage } from '../../lib/api'
import type { Company, User } from '../../lib/types'
import Field from '../../components/Field'

type FormState = {
  fullName: string
  email: string
  password: string
  locale: 'es' | 'en'
  isActive: boolean
}

const empty = (company: Company): FormState => ({
  fullName: '',
  email: '',
  password: '',
  locale: company.defaultLocale,
  isActive: true,
})

/**
 * Gestión de los administradores (company_admin) de una empresa.
 */
export default function CompanyUsers({ company }: { company: Company }) {
  const { t } = useTranslation()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [form, setForm] = useState<FormState>(() => empty(company))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const base = `/admin/companies/${company.id}/users`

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

  function startNew() {
    setForm(empty(company))
    setError(null)
    setEditing('new')
  }

  function startEdit(user: User) {
    setForm({
      fullName: user.fullName,
      email: user.email,
      password: '',
      locale: user.locale,
      isActive: user.isActive,
    })
    setError(null)
    setEditing(user)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const body: Record<string, unknown> = { ...form }
    if (editing !== 'new' && !form.password) delete body.password
    try {
      if (editing === 'new') {
        await api(base, { method: 'POST', body })
      } else if (editing) {
        await api(`${base}/${editing.id}`, { method: 'PATCH', body })
      }
      setEditing(null)
      await load()
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(user: User) {
    if (!window.confirm(t('admin.users.confirmDelete', { name: user.fullName }))) return
    try {
      await api(`${base}/${user.id}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      setError(err)
    }
  }

  const fe = error instanceof ApiError ? error.fieldErrors : {}
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  return (
    <div className="space-y-4">
      {error != null && !editing && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage(error)}
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-lg bg-slate-50 p-4" noValidate>
          {error != null && (
            <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage(error)}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.users.fullName')} error={fe.fullName}>
              <input
                className="input"
                value={form.fullName}
                onChange={(e) => set('fullName', e.target.value)}
              />
            </Field>
            <Field label={t('admin.users.email')} error={fe.email}>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </Field>
            <Field
              label={t('admin.users.password')}
              error={fe.password}
              help={editing !== 'new' ? t('admin.users.passwordHelpEdit') : undefined}
            >
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
              />
            </Field>
            <Field label={t('admin.users.locale')} error={fe.locale}>
              <select
                className="input"
                value={form.locale}
                onChange={(e) => set('locale', e.target.value as 'es' | 'en')}
              >
                <option value="es">{t('language.es')}</option>
                <option value="en">{t('language.en')}</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand"
                checked={form.isActive}
                onChange={(e) => set('isActive', e.target.checked)}
              />
              {t('admin.users.isActive')}
            </label>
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
            + {t('admin.users.new')}
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : users.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          {t('admin.users.empty')}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold">
                {user.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">{user.fullName}</p>
                <p className="truncate text-xs text-slate-500">
                  {user.email} · {user.locale.toUpperCase()} ·{' '}
                  {user.isActive ? t('common.active') : t('common.inactive')}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => startEdit(user)}>
                  {t('common.edit')}
                </button>
                <button type="button" className="btn-danger px-3 py-1.5" onClick={() => handleDelete(user)}>
                  {t('common.delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
