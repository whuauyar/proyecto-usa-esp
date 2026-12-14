import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Modal from '../Modal'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Contract } from '../../lib/types'
import { today } from '../../lib/format'

/** Anular con motivo (obligatorio); conserva el número */
export function VoidContractDialog({ contract, onClose, onDone }: { contract: Contract; onClose: () => void; onDone: (c: Contract) => void }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation()
    setBusy(true)
    setError(null)
    try {
      onDone(await api<Contract>(`/contracts/${contract.id}/void`, { method: 'POST', body: { reason } }))
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422 ? (err.fieldErrors.reason ?? errorMessage(err)) : errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={t('contracts.voidTitle', { label: contract.label })} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">{t('contracts.voidHelp')}</p>
        <div>
          <label className="label" htmlFor="contract-void-reason">
            {t('estimates.voidReason')} *
          </label>
          <textarea id="contract-void-reason" className="input" rows={3} required minLength={3} maxLength={500} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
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

/** Marcar como firmado: pide la fecha de firma (hoy por defecto) */
export function SignDialog({ contract, onClose, onDone }: { contract: Contract; onClose: () => void; onDone: (c: Contract) => void }) {
  const { t } = useTranslation()
  const [signedAt, setSignedAt] = useState(today())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation()
    setBusy(true)
    setError(null)
    try {
      onDone(await api<Contract>(`/contracts/${contract.id}/status`, { method: 'POST', body: { status: 'signed', signedAt } }))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={t('contracts.signTitle', { label: contract.label })} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">{t('contracts.signHelp')}</p>
        <div>
          <label className="label" htmlFor="contract-signed-at">
            {t('contracts.fields.signedAt')}
          </label>
          <input id="contract-signed-at" type="date" className="input" required max={today()} value={signedAt} onChange={(e) => setSignedAt(e.target.value)} />
        </div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy || !signedAt}>
            ✍ {t('contracts.actions.sign')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
