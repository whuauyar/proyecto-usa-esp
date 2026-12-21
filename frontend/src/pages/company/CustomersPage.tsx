import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Customer } from '../../lib/types'
import Field from '../../components/Field'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'

type Form = Omit<Customer, 'id'>
const EMPTY: Form = {
  name: '',
  address: null,
  cityStateZip: null,
  externalCode: null,
  email: null,
  phone: null,
  notes: null,
}
const TEXT_FIELDS = ['address', 'cityStateZip', 'email', 'phone'] as const

export default function CustomersPage() {
  const { t } = useTranslation()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setCustomers(await api<Customer[]>(`/customers${search ? `?q=${encodeURIComponent(search)}` : ''}`))
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  async function handleDelete(customer: Customer) {
    if (!confirm(t('customers.confirmDelete', { name: customer.name }))) return
    try {
      await api(`/customers/${customer.id}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      alert(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('customers.title')}
        subtitle={t('customers.subtitle')}
        actions={
          <button type="button" className="btn-primary" onClick={() => setEditing('new')}>
            + {t('customers.new')}
          </button>
        }
      />

      <input
        type="search"
        className="input mb-4 max-w-sm"
        placeholder={t('customers.search')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && customers.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : customers.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{t('customers.empty')}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {customers.map((c) => (
            <div key={c.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{c.name}</p>
                  {c.externalCode && (
                    <p className="text-xs text-slate-500">
                      {t('customers.fields.externalCode')}: {c.externalCode}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setEditing(c)}>
                    {t('common.edit')}
                  </button>
                  <button type="button" className="btn-danger px-3 py-1.5" onClick={() => handleDelete(c)}>
                    {t('common.delete')}
                  </button>
                </div>
              </div>
              <div className="mt-2 space-y-0.5 text-sm text-slate-600">
                {c.address && <p>{c.address}</p>}
                {c.cityStateZip && <p>{c.cityStateZip}</p>}
                {(c.phone || c.email) && <p className="text-slate-500">{[c.phone, c.email].filter(Boolean).join(' · ')}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <CustomerModal
          customer={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            await load()
          }}
        />
      )}
    </div>
  )
}

function CustomerModal({
  customer,
  onClose,
  onSaved,
}: {
  customer: Customer | null
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState<Form>(customer ? { ...customer } : EMPTY)
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const set = (key: keyof Form, value: string) => setForm((f) => ({ ...f, [key]: value === '' && key !== 'name' ? null : value }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setFieldErrors({})
    setError(null)
    try {
      await api(customer ? `/customers/${customer.id}` : '/customers', {
        method: customer ? 'PUT' : 'POST',
        body: form,
      })
      onSaved()
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setFieldErrors(err.fieldErrors)
      else setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={customer ? t('customers.edit') : t('customers.new')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label={t('customers.fields.name')} error={fieldErrors.name}>
          <input className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {/* Customer ID: lo genera el sistema (1.001, 1.002…) y no se edita */}
          <Field label={t('customers.fields.externalCode')}>
            <input className="input bg-slate-50 font-mono" value={form.externalCode ?? ''} placeholder={t('customers.autoCode')} readOnly disabled />
          </Field>
          {TEXT_FIELDS.map((key) => (
            <Field key={key} label={t(`customers.fields.${key}`)} error={fieldErrors[key]}>
              <input
                className="input"
                type={key === 'email' ? 'email' : 'text'}
                value={form[key] ?? ''}
                onChange={(e) => set(key, e.target.value)}
              />
            </Field>
          ))}
        </div>
        <Field label={t('customers.fields.notes')} error={fieldErrors.notes}>
          <textarea className="input" rows={3} value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
