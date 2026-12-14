import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Customer, Estimate, Job, JobPhoto } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import StatusBadge from '../../components/StatusBadge'
import { JobModal } from './JobsPage'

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
  const [uploading, setUploading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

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

  async function handleUpload(files: FileList | null) {
    if (!files?.length) return
    setUploading(true)
    setError(null)
    const failed: string[] = []
    for (const file of Array.from(files)) {
      const form = new FormData()
      form.append('photo', file)
      try {
        await api(`/jobs/${id}/photos`, { method: 'POST', body: form })
      } catch (err) {
        const msg = err instanceof ApiError && err.status === 422 ? Object.values(err.fieldErrors)[0] : errorMessage(err)
        failed.push(`${file.name}: ${msg}`)
      }
    }
    if (fileInput.current) fileInput.current.value = ''
    setUploading(false)
    if (failed.length) setError(failed.join('\n'))
    await load()
  }

  async function movePhoto(photo: JobPhoto, jobId: number) {
    try {
      await api(`/jobs/${id}/photos/${photo.id}`, { method: 'PATCH', body: { jobId } })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function togglePublic(photo: JobPhoto) {
    try {
      await api(`/jobs/${id}/photos/${photo.id}`, { method: 'PATCH', body: { isPublic: !photo.isPublic } })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function deletePhoto(photo: JobPhoto) {
    if (!confirm(t('jobs.photos.confirmDelete'))) return
    try {
      await api(`/jobs/${id}/photos/${photo.id}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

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

  const photos = job.photos ?? []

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

      <section className="card p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">{t('jobs.photos.title')}</h2>
            <p className="text-xs text-slate-500">{t('jobs.photos.hint')}</p>
          </div>
          <label className={`btn-primary cursor-pointer ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
            {uploading ? t('jobs.photos.uploading') : `+ ${t('jobs.photos.add')}`}
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => handleUpload(e.target.files)}
            />
          </label>
        </div>
        {photos.length === 0 ? (
          <p className="text-sm text-slate-500">{t('jobs.photos.empty')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo) => (
              <figure key={photo.id} className="overflow-hidden rounded-lg border border-slate-200">
                <a href={photo.url} target="_blank" rel="noreferrer">
                  <img src={photo.url} alt={photo.caption ?? job.name} loading="lazy" className="aspect-square w-full object-cover" />
                </a>
                <figcaption className="flex items-center justify-between gap-1 p-2">
                  <button
                    type="button"
                    onClick={() => togglePublic(photo)}
                    title={photo.isPublic ? t('jobs.photos.makePrivate') : t('jobs.photos.makePublic')}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      photo.isPublic ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {photo.isPublic ? t('jobs.photos.public') : t('jobs.photos.private')}
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePhoto(photo)}
                    aria-label={t('common.delete')}
                    className="rounded px-1.5 text-sm text-red-600 hover:bg-red-50"
                  >
                    ✕
                  </button>
                </figcaption>
                {allJobs.length > 1 && (
                  <select
                    className="w-full border-t border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600"
                    value=""
                    aria-label={t('jobs.photos.moveTo')}
                    onChange={(e) => e.target.value && movePhoto(photo, Number(e.target.value))}
                  >
                    <option value="">{t('jobs.photos.moveTo')}</option>
                    {allJobs
                      .filter((j) => j.id !== job.id)
                      .map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.name}
                        </option>
                      ))}
                  </select>
                )}
              </figure>
            ))}
          </div>
        )}
      </section>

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
