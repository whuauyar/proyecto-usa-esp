import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, downloadFile, errorMessage, tokenStore } from '../../lib/api'
import Field from '../../components/Field'
import PageHeader from '../../components/PageHeader'

type Counts = Record<string, number>

interface Status {
  counts: Counts
  safetyCopies: { name: string; createdAt: string }[]
}

interface Inspection {
  createdAt: string
  counts: Counts
  current: Counts
  includesYou: boolean
}

/** Tablas que se muestran en la comparación, en este orden */
const SHOWN = [
  'companies',
  'users',
  'customers',
  'jobs',
  'estimates',
  'contracts',
  'receipts',
  'contact_requests',
  'job_photos',
] as const

function Alert({ error }: { error: unknown }) {
  return (
    <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {errorMessage(error)}
    </div>
  )
}

/** Superadmin: descargar toda la base de datos y restaurarla desde un archivo */
export default function DatabaseBackupPage() {
  const { t, i18n } = useTranslation()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [downloading, setDownloading] = useState(false)

  const [file, setFile] = useState<File | null>(null)
  const [checking, setChecking] = useState(false)
  const [inspection, setInspection] = useState<Inspection | null>(null)
  const [password, setPassword] = useState('')
  const [restoring, setRestoring] = useState(false)
  const [restoreError, setRestoreError] = useState<unknown>(null)
  const latestFile = useRef<File | null>(null)

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso))

  const load = useCallback(() => {
    api<Status>('/admin/database').then(setStatus).catch(setError)
  }, [])
  useEffect(load, [load])

  // Cerrar la página a mitad no cancela la restauración, pero se perdería el resultado
  useEffect(() => {
    if (!restoring) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [restoring])

  async function download(path: string, fallback: string) {
    setDownloading(true)
    setError(null)
    try {
      await downloadFile(path, {}, fallback)
    } catch (err) {
      setError(err)
    } finally {
      setDownloading(false)
    }
  }

  async function choose(next: File | null) {
    latestFile.current = next
    setFile(next)
    setInspection(null)
    setRestoreError(null)
    setPassword('')
    if (!next) return
    setChecking(true)
    const body = new FormData()
    body.append('file', next)
    try {
      const result = await api<Inspection>('/admin/database/inspect', { method: 'POST', body })
      if (latestFile.current === next) setInspection(result)
    } catch (err) {
      if (latestFile.current === next) setRestoreError(err)
    } finally {
      if (latestFile.current === next) setChecking(false)
    }
  }

  async function restore(event: FormEvent) {
    event.preventDefault()
    if (!file) return
    setRestoring(true)
    setRestoreError(null)
    const body = new FormData()
    body.append('file', file)
    body.append('currentPassword', password)
    try {
      await api('/admin/database/restore', { method: 'POST', body })
    } catch (err) {
      setRestoreError(err)
      setRestoring(false)
      return
    }
    // La restauración cierra todas las sesiones, también esta
    tokenStore.clear()
    window.location.assign('/login?restored=1')
  }

  const passwordError = restoreError instanceof ApiError ? restoreError.fieldErrors.currentPassword : undefined

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title={t('backup.title')} subtitle={t('backup.subtitle')} />
      {error != null && <Alert error={error} />}

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold text-slate-900">{t('backup.createTitle')}</h2>
        <p className="text-sm text-slate-600">{t('backup.createDesc')}</p>
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('backup.filesNote')}</p>
        <p className="text-sm text-slate-500">{t('backup.sensitive')}</p>
        <button
          type="button"
          className="btn-primary"
          disabled={downloading || restoring}
          onClick={() => download('/admin/database/backup', 'backup.gz')}
        >
          {downloading ? t('backup.generating') : t('backup.generate')}
        </button>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-slate-900">{t('backup.restoreTitle')}</h2>
        <p className="text-sm text-slate-600">{t('backup.restoreDesc')}</p>
        <Field label={t('backup.choose')}>
          <input
            type="file"
            className="input"
            disabled={restoring}
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
          />
        </Field>
        {checking && <p className="text-sm text-slate-500">{t('backup.checking')}</p>}
        {restoreError != null && !passwordError && <Alert error={restoreError} />}

        {inspection && (
          <form onSubmit={restore} className="space-y-4">
            <p className="font-medium text-slate-900">{t('backup.madeOn', { date: formatDate(inspection.createdAt) })}</p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5 text-left font-medium">{t('backup.record')}</th>
                  <th className="py-1.5 text-right font-medium">{t('backup.now')}</th>
                  <th className="py-1.5 text-right font-medium">{t('backup.inBackup')}</th>
                </tr>
              </thead>
              <tbody>
                {SHOWN.map((table) => {
                  const now = inspection.current[table] ?? 0
                  const then = inspection.counts[table] ?? 0
                  return (
                    <tr key={table} className="border-b border-slate-100">
                      <td className="py-1.5">{t(`backup.tables.${table}`)}</td>
                      <td className="py-1.5 text-right tabular-nums">{now}</td>
                      <td className={`py-1.5 text-right tabular-nums ${now === then ? '' : 'font-semibold text-red-700'}`}>
                        {then}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{t('backup.warning')}</p>
            {!inspection.includesYou && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('backup.notYou')}</p>
            )}
            <Field label={t('backup.password')} error={passwordError}>
              <input
                type="password"
                autoComplete="current-password"
                className="input"
                value={password}
                disabled={restoring}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            <button type="submit" className="btn-danger" disabled={restoring || !password}>
              {restoring ? t('backup.restoring') : t('backup.restore')}
            </button>
          </form>
        )}
      </section>

      {status && (
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold text-slate-900">{t('backup.copiesTitle')}</h2>
          <p className="text-sm text-slate-600">
            {status.safetyCopies.length ? t('backup.copiesDesc') : t('backup.copiesEmpty')}
          </p>
          <ul className="divide-y divide-slate-100">
            {status.safetyCopies.map((copy) => (
              <li key={copy.name} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>{formatDate(copy.createdAt)}</span>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={downloading || restoring}
                  onClick={() => download(`/admin/database/safety-copies/${copy.name}`, copy.name)}
                >
                  {t('backup.download')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
