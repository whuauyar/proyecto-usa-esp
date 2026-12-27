import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, downloadFile, errorMessage } from '../lib/api'
import Field from './Field'
import PasswordInput from './PasswordInput'

type Counts = Record<string, number>

interface Inspection {
  createdAt: string
  companyName: string
  counts: Counts
  current: Counts
  missingPhotos: number
}

/** Tablas que se muestran en la comparación, en este orden */
const SHOWN = [
  'customers',
  'jobs',
  'estimates',
  'contracts',
  'receipts',
  'contact_requests',
  'ratings',
  'job_photos',
] as const

function Alert({ error }: { error: unknown }) {
  return (
    <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {errorMessage(error)}
    </div>
  )
}

function useDateFormat() {
  const { i18n } = useTranslation()
  return (iso: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso))
}

/** Restaurar desde un archivo y copias previas (solo superadmin) */
function RestoreCompany({ basePath, onRestored }: { basePath: string; onRestored?: () => void }) {
  const { t } = useTranslation()
  const formatDate = useDateFormat()
  const [copies, setCopies] = useState<{ name: string; createdAt: string }[] | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [checking, setChecking] = useState(false)
  const [inspection, setInspection] = useState<Inspection | null>(null)
  const [password, setPassword] = useState('')
  const [restoring, setRestoring] = useState(false)
  const [restored, setRestored] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const latestFile = useRef<File | null>(null)

  const loadCopies = useCallback(() => {
    api<{ name: string; createdAt: string }[]>(`${basePath}/safety-copies`).then(setCopies).catch(setError)
  }, [basePath])
  useEffect(loadCopies, [loadCopies])

  // Cerrar la página a mitad no cancela la restauración, pero se perdería el resultado
  useEffect(() => {
    if (!restoring) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [restoring])

  async function choose(next: File | null) {
    latestFile.current = next
    setFile(next)
    setInspection(null)
    setRestored(null)
    setError(null)
    setPassword('')
    setChecking(next !== null)
    if (!next) return
    const body = new FormData()
    body.append('file', next)
    try {
      const result = await api<Inspection>(`${basePath}/inspect`, { method: 'POST', body })
      if (latestFile.current === next) setInspection(result)
    } catch (err) {
      if (latestFile.current === next) setError(err)
    } finally {
      if (latestFile.current === next) setChecking(false)
    }
  }

  async function restore(event: FormEvent) {
    event.preventDefault()
    if (!file || !inspection) return
    setRestoring(true)
    setError(null)
    const body = new FormData()
    body.append('file', file)
    body.append('currentPassword', password)
    try {
      await api(`${basePath}/restore`, { method: 'POST', body })
      const name = inspection.companyName
      await choose(null)
      if (fileInput.current) fileInput.current.value = ''
      setRestored(name)
      loadCopies()
      onRestored?.()
    } catch (err) {
      setError(err)
    } finally {
      setRestoring(false)
    }
  }

  const passwordError = error instanceof ApiError ? error.fieldErrors.currentPassword : undefined

  return (
    <>
      <section className="space-y-4 border-t border-slate-200 pt-5">
        <h3 className="font-semibold text-slate-900">{t('backup.restoreTitle')}</h3>
        <p className="text-sm text-slate-600">{t('backup.restoreDesc')}</p>
        <Field label={t('backup.choose')}>
          <input
            ref={fileInput}
            type="file"
            className="input"
            disabled={restoring}
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
          />
        </Field>
        {checking && <p className="text-sm text-slate-500">{t('backup.checking')}</p>}
        {error != null && !passwordError && <Alert error={error} />}
        {restored && (
          <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
            {t('backup.restored', { company: restored })}
          </p>
        )}

        {inspection && (
          <form onSubmit={restore} className="space-y-4">
            <p className="font-medium text-slate-900">
              {t('backup.madeOn', { company: inspection.companyName, date: formatDate(inspection.createdAt) })}
            </p>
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
            {inspection.missingPhotos > 0 && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {t('backup.missingPhotos', { count: inspection.missingPhotos })}
              </p>
            )}
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {t('backup.warning', { company: inspection.companyName })}
            </p>
            <Field label={t('backup.password')} error={passwordError}>
              <PasswordInput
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

      {copies && (
        <section className="space-y-3 border-t border-slate-200 pt-5">
          <h3 className="font-semibold text-slate-900">{t('backup.copiesTitle')}</h3>
          <p className="text-sm text-slate-600">{copies.length ? t('backup.copiesDesc') : t('backup.copiesEmpty')}</p>
          <ul className="divide-y divide-slate-100">
            {copies.map((copy) => (
              <li key={copy.name} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>{formatDate(copy.createdAt)}</span>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={restoring}
                  onClick={() => downloadFile(`${basePath}/safety-copies/${copy.name}`, {}, copy.name).catch(setError)}
                >
                  {t('backup.download')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** Backup de una empresa: descargar y, para el superadmin, restaurar */
export default function CompanyBackup({
  basePath,
  canRestore = false,
  onRestored,
}: {
  basePath: string
  canRestore?: boolean
  onRestored?: () => void
}) {
  const { t } = useTranslation()
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function download() {
    setDownloading(true)
    setError(null)
    try {
      await downloadFile(basePath, {}, 'backup.gz')
    } catch (err) {
      setError(err)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <h3 className="font-semibold text-slate-900">{t('backup.createTitle')}</h3>
        <p className="text-sm text-slate-600">{t('backup.createDesc')}</p>
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('backup.filesNote')}</p>
        <p className="text-sm text-slate-500">{t('backup.sensitive')}</p>
        {error != null && <Alert error={error} />}
        <button type="button" className="btn-primary" disabled={downloading} onClick={download}>
          {downloading ? t('backup.generating') : t('backup.generate')}
        </button>
        {!canRestore && <p className="text-sm text-slate-500">{t('backup.howToRestore')}</p>}
      </section>
      {canRestore && <RestoreCompany basePath={basePath} onRestored={onRestored} />}
    </div>
  )
}
