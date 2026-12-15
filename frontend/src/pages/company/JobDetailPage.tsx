import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Customer, Estimate, Job } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import StatusBadge from '../../components/StatusBadge'
import { JobModal } from './JobsPage'
import JobPhotoManager from '../../components/photos/JobPhotoManager'

export default function JobDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState<Job | null>(null)
  const [estimates, setEstimates] = useState<Estimate[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [allJobs, setAllJobs] = useState<Job[]>([])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [j, e] = await Promise.all([api<Job>(`/jobs/${id}`), api<Estimate[]>(`/estimates?jobId=${id}`)])
      setJob(j)
      setEstimates(e)
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
    api<Customer[]>('/customers').then(setCustomers).catch(() => {})
    api<Job[]>('/jobs').then(setAllJobs).catch(() => {})
  }, [load])

  async function deleteJob() {
    if (!job || !confirm(t('jobs.confirmDeleteWithPhotos', { name: job.name, count: job.photos?.length ?? 0 }))) return
    try {
      await api(`/jobs/${job.id}`, { method: 'DELETE' })
      navigate('/jobs')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  if (!job) {
    return error ? (
      <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
    ) : (
      <p className="text-sm text-slate-500">{t('common.loading')}</p>
    )
  }

  return (
    <div className="space-y-5">
      <Link to="/jobs" className="text-sm text-brand hover:underline">
        ← {t('jobs.back')}
      </Link>

      <section className="card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900">{job.name}</h1>
              <StatusBadge kind="job" status={job.status} />
            </div>
            <p className="mt-1 text-sm text-slate-600">{job.customer?.name ?? t('jobs.noCustomer')}</p>
            <p className="mt-1 text-sm text-slate-500">
              {t(`workType.${job.workType}`)}
              {job.address ? ` · ${job.address}` : ''}
            </p>
            {job.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{job.description}</p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
              {t('common.edit')}
            </button>
            <button type="button" className="btn-danger" onClick={deleteJob}>
              {t('common.delete')}
            </button>
          </div>
        </div>
      </section>

      {error && <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <JobPhotoManager job={job} otherJobs={allJobs.filter((j) => j.id !== job.id)} onChanged={load} />

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">{t('jobs.estimates')}</h2>
          <Link to={`/estimates/new?jobId=${job.id}`} className="btn-primary">
            + {t('estimates.new')}
          </Link>
        </div>
        {estimates.length === 0 ? (
          <p className="text-sm text-slate-500">{t('estimates.empty')}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {estimates.map((e) => (
              <li key={e.id}>
                <Link to={`/estimates/${e.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50">
                  <span className="font-medium">{e.number !== null ? `#${e.number}` : e.label}</span>
                  <span className="text-sm text-slate-500">{formatDate(e.issueDate)}</span>
                  <StatusBadge kind="estimate" status={e.status} />
                  <span className="ml-auto font-medium">{money(e.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <JobModal
          job={job}
          customers={customers}
          onClose={() => setEditing(false)}
          onSaved={async () => {
            setEditing(false)
            await load()
          }}
        />
      )}
    </div>
  )
}
