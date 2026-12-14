import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Customer, Job, JobStatus, PortfolioCategory, WorkType } from '../../lib/types'
import Field from '../../components/Field'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'

export const WORK_TYPES: WorkType[] = ['interior', 'exterior', 'other']
export const JOB_STATUSES: JobStatus[] = ['active', 'on_hold', 'completed']

export default function JobsPage() {
  const { t } = useTranslation()
  const [jobs, setJobs] = useState<Job[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerId, setCustomerId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setJobs(await api<Job[]>(`/jobs${customerId ? `?customerId=${customerId}` : ''}`))
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [customerId])

  useEffect(() => {
    load()
  }, [load])
  useEffect(() => {
    api<Customer[]>('/customers').then(setCustomers).catch(() => {})
  }, [])

  return (
    <div>
      <PageHeader
        title={t('jobs.title')}
        subtitle={t('jobs.subtitle')}
        actions={
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
            + {t('jobs.new')}
          </button>
        }
      />

      <select className="input mb-4 max-w-sm" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
        <option value="">{t('jobs.allCustomers')}</option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && jobs.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : jobs.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{t('jobs.empty')}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {jobs.map((job) => (
            <Link key={job.id} to={`/jobs/${job.id}`} className="card block p-4 transition hover:border-brand hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-slate-900">{job.name}</p>
                <StatusBadge kind="job" status={job.status} />
              </div>
              <p className="mt-1 text-sm text-slate-600">{job.customer?.name ?? t('jobs.noCustomer')}</p>
              <p className="mt-1 text-xs text-slate-500">
                {t(`workType.${job.workType}`)}
                {job.address ? ` · ${job.address}` : ''}
              </p>
            </Link>
          ))}
        </div>
      )}

      {creating && (
        <JobModal
          job={null}
          customers={customers}
          defaultCustomerId={customerId ? Number(customerId) : customers[0]?.id}
          onClose={() => setCreating(false)}
          onSaved={async () => {
            setCreating(false)
            await load()
          }}
        />
      )}
    </div>
  )
}

export function JobModal({
  job,
  customers,
  defaultCustomerId,
  onClose,
  onSaved,
}: {
  job: Job | null
  customers: Customer[]
  defaultCustomerId?: number
  onClose: () => void
  onSaved: (job: Job) => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState({
    customerId: job ? job.customerId : (defaultCustomerId ?? null),
    name: job?.name ?? '',
    address: job?.address ?? '',
    workType: job?.workType ?? ('interior' as WorkType),
    categoryId: job?.categoryId ?? null,
    status: job?.status ?? ('active' as JobStatus),
    description: job?.description ?? '',
  })
  const [categories, setCategories] = useState<PortfolioCategory[]>([])
  useEffect(() => {
    api<PortfolioCategory[]>('/portfolio/categories').then(setCategories).catch(() => {})
  }, [])
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setFieldErrors({})
    setError(null)
    try {
      const saved = await api<Job>(job ? `/jobs/${job.id}` : '/jobs', {
        method: job ? 'PUT' : 'POST',
        body: { ...form, address: form.address || null, description: form.description || null },
      })
      onSaved(saved)
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setFieldErrors(err.fieldErrors)
      else setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={job ? t('jobs.edit') : t('jobs.new')} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label={t('jobs.fields.customer')} error={fieldErrors.customerId}>
          <select
            className="input"
            value={form.customerId ?? ''}
            onChange={(e) => setForm({ ...form, customerId: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">{t('jobs.noCustomer')}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('jobs.fields.name')} error={fieldErrors.name}>
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label={t('jobs.fields.address')} error={fieldErrors.address}>
          <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('jobs.fields.workType')}>
            <select className="input" value={form.workType} onChange={(e) => setForm({ ...form, workType: e.target.value as WorkType })}>
              {WORK_TYPES.map((w) => (
                <option key={w} value={w}>
                  {t(`workType.${w}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('jobs.fields.status')}>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}>
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`status.job.${s}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t('jobs.fields.category')} error={fieldErrors.categoryId}>
          <select
            className="input"
            value={form.categoryId ?? ''}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">{t('portfolio.uncategorized')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEs}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('jobs.fields.description')} error={fieldErrors.description}>
          <textarea className="input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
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
