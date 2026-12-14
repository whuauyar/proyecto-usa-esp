import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Modal from '../Modal'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Estimate, EstimateStatus } from '../../lib/types'

/** Anular: pide el motivo (obligatorio) */
export function VoidDialog({
  estimate,
  onClose,
  onDone,
}: {
  estimate: Estimate
  onClose: () => void
  onDone: (e: Estimate) => void
}) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation() // el modal está dentro del formulario del presupuesto (árbol de React)
    setBusy(true)
    setError(null)
    try {
      onDone(await api<Estimate>(`/estimates/${estimate.id}/void`, { method: 'POST', body: { reason } }))
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422 ? (err.fieldErrors.reason ?? errorMessage(err)) : errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={t('estimates.voidTitle', { number: estimate.label })} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">{t('estimates.voidHelp')}</p>
        <div>
          <label className="label" htmlFor="void-reason">
            {t('estimates.voidReason')} *
          </label>
          <textarea
            id="void-reason"
            className="input"
            rows={3}
            required
            minLength={3}
            maxLength={500}
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-danger" disabled={busy || reason.trim().length < 3}>
            {t('estimates.voidConfirm')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Número definitivo de una copia (sugerido max+1 de la obra, editable) */
export function NumberDialog({
  estimate,
  status,
  onClose,
  onDone,
}: {
  estimate: Estimate
  status: EstimateStatus
  onClose: () => void
  onDone: (e: Estimate) => void
}) {
  const { t } = useTranslation()
  const [number, setNumber] = useState<number | ''>('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ number: number }>(`/estimates/defaults?jobId=${estimate.jobId}`)
      .then((d) => setNumber(d.number))
      .catch(() => setNumber(''))
  }, [estimate.jobId])

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation() // el modal está dentro del formulario del presupuesto (árbol de React)
    setBusy(true)
    setError(null)
    try {
      onDone(
        await api<Estimate>(`/estimates/${estimate.id}/status`, {
          method: 'POST',
          body: { status, number: number === '' ? undefined : number },
        })
      )
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422 ? (err.fieldErrors.number ?? errorMessage(err)) : errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={t('estimates.numberTitle')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          {t('estimates.numberHelp', { label: estimate.label, action: t(`estimates.actions.${status}`).toLowerCase() })}
        </p>
        <div>
          <label className="label" htmlFor="final-number">
            {t('estimates.fields.number')}
          </label>
          <input
            id="final-number"
            type="number"
            min={1}
            className="input"
            required
            autoFocus
            value={number}
            onChange={(e) => setNumber(e.target.value === '' ? '' : Number(e.target.value))}
          />
        </div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy || number === ''}>
            {t(`estimates.actions.${status}`)}
          </button>
        </div>
      </form>
    </Modal>
  )
}
