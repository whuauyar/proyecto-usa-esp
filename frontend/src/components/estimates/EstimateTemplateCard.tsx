import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, downloadFile, errorMessage } from '../../lib/api'

/** Plantilla Excel de presupuestos de la empresa: descargar, subir la propia o volver a la de por defecto */
export default function EstimateTemplateCard() {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [custom, setCustom] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    api<{ custom: boolean }>('/templates/estimate')
      .then((d) => setCustom(d.custom))
      .catch(() => setCustom(false))
  }, [])

  async function run(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true)
    setMessage(null)
    try {
      await fn()
      if (ok) setMessage({ ok: true, text: ok })
    } catch (err) {
      const text = err instanceof ApiError && err.status === 422 ? (err.fieldErrors.file ?? errorMessage(err)) : errorMessage(err)
      setMessage({ ok: false, text })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-3 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-900">📊 {t('estimateTemplate.title')}</h2>
          <p className="text-sm text-slate-500">{t('estimateTemplate.help')}</p>
        </div>
        {custom !== null && (
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${custom ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
            {custom ? t('estimateTemplate.current') : t('estimateTemplate.default')}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500">{t('estimateTemplate.rules')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => run(() => downloadFile('/templates/estimate/download', {}, 'plantilla.xlsx'))}>
          ⬇ {t('estimateTemplate.download')}
        </button>
        <input
          ref={input}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            const form = new FormData()
            form.append('file', file)
            run(async () => {
              await api('/templates/estimate', { method: 'POST', body: form })
              setCustom(true)
            }, t('estimateTemplate.uploaded'))
          }}
        />
        <button type="button" className="btn-primary" disabled={busy} onClick={() => input.current?.click()}>
          ⬆ {t('estimateTemplate.upload')}
        </button>
        {custom && (
          <button
            type="button"
            className="btn-secondary text-red-600"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api('/templates/estimate', { method: 'DELETE' })
                setCustom(false)
              })
            }
          >
            {t('estimateTemplate.remove')}
          </button>
        )}
      </div>
      {message && (
        <p className={`rounded-lg p-3 text-sm ${message.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{message.text}</p>
      )}
    </div>
  )
}
