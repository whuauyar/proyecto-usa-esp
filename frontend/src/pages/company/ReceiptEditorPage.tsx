import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, downloadFile, errorMessage, openPdf } from '../../lib/api'
import type { Contract, Customer, Job, PaymentMethod, Receipt } from '../../lib/types'
import { formatDate, today } from '../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import Field from '../../components/Field'
import TranslateButton from '../../components/TranslateButton'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
import DocumentPhotos from '../../components/photos/DocumentPhotos'
import DocumentSignatures from '../../components/signatures/DocumentSignatures'

const METHODS: PaymentMethod[] = ['cash', 'check', 'zelle', 'transfer', 'card', 'other']

interface Form {
  receiptDate: string
  amount: string
  clientName: string
  clientAddress: string
  description: string
  paymentMethod: PaymentMethod | ''
  paymentReference: string
  notes: string
  locale: 'es' | 'en'
  customerId: number | null
  jobId: number | null
  contractId: number | null
}

const s = (v: string | null | undefined) => v ?? ''
const toForm = (r: Receipt): Form => ({
  receiptDate: r.receiptDate,
  amount: String(r.amount),
  clientName: s(r.clientName),
  clientAddress: s(r.clientAddress),
  description: s(r.description),
  paymentMethod: r.paymentMethod ?? '',
  paymentReference: s(r.paymentReference),
  notes: s(r.notes),
  locale: r.locale,
  customerId: r.customerId,
  jobId: r.jobId,
  contractId: r.contractId,
})
const addressOf = (c: Customer) => [c.address, c.cityStateZip].filter(Boolean).join(', ')

/**
 * Recibo de pago, pensado para el teléfono en la obra: monto, quién paga y por qué,
 * fotos Antes/Después y las dos firmas en pantalla.
 */
export default function ReceiptEditorPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const { company } = useAuth()

  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [voiding, setVoiding] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const [cs, js, ks] = await Promise.all([api<Customer[]>('/customers'), api<Job[]>('/jobs'), api<Contract[]>('/contracts?kind=contract')])
        if (cancelled) return
        setCustomers(cs)
        setJobs(js)
        setContracts(ks.filter((k) => k.status !== 'void'))
        if (isNew) {
          setReceipt(null)
          setForm({
            receiptDate: today(),
            amount: '',
            clientName: '',
            clientAddress: '',
            description: '',
            paymentMethod: '',
            paymentReference: '',
            notes: '',
            locale: (company?.defaultLocale as 'es' | 'en') ?? 'en',
            customerId: null,
            jobId: null,
            contractId: null,
          })
        } else {
          const r = await api<Receipt>(`/receipts/${id}`)
          if (cancelled) return
          setReceipt(r)
          setForm(toForm(r))
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err))
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [id, isNew, company])

  const apply = (r: Receipt) => {
    setReceipt(r)
    setForm(toForm(r))
  }
  const locked = receipt !== null && receipt.status !== 'draft'

  if (!form) {
    return error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : <p className="text-sm text-slate-500">{t('common.loading')}</p>
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setNotice(false)
    setForm((f) => (f ? { ...f, [key]: value } : f))
  }

  function chooseCustomer(customerId: number | null) {
    const c = customers.find((x) => x.id === customerId)
    setNotice(false)
    setForm((f) =>
      f
        ? {
            ...f,
            customerId,
            jobId: f.jobId && jobs.find((j) => j.id === f.jobId)?.customerId === customerId ? f.jobId : null,
            ...(c ? { clientName: c.name, clientAddress: addressOf(c) } : {}),
          }
        : f
    )
  }
  function chooseContract(contractId: number | null) {
    const k = contracts.find((x) => x.id === contractId)
    setNotice(false)
    setForm((f) =>
      f
        ? {
            ...f,
            contractId,
            ...(k
              ? { customerId: k.customerId, jobId: k.jobId, clientName: s(k.clientName) || f.clientName, clientAddress: s(k.clientAddress) || f.clientAddress }
              : {}),
          }
        : f
    )
  }

  async function handleSave(e?: FormEvent) {
    e?.preventDefault()
    if (!form || locked) return
    setSaving(true)
    setError(null)
    setNotice(false)
    setFieldErrors({})
    const nul = (v: string) => (v.trim() === '' ? null : v.trim())
    const body = {
      receiptDate: form.receiptDate,
      amount: form.amount === '' ? undefined : Number(form.amount),
      clientName: nul(form.clientName),
      clientAddress: nul(form.clientAddress),
      description: nul(form.description),
      paymentMethod: form.paymentMethod || null,
      paymentReference: nul(form.paymentReference),
      notes: nul(form.notes),
      locale: form.locale,
      customerId: form.customerId,
      jobId: form.jobId,
      contractId: form.contractId,
    }
    try {
      const saved = await api<Receipt>(isNew ? '/receipts' : `/receipts/${id}`, { method: isNew ? 'POST' : 'PUT', body })
      apply(saved)
      setNotice(true)
      if (isNew) navigate(`/receipts/${saved.id}`, { replace: true })
      return saved
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setFieldErrors(err.fieldErrors)
        setError(t('errors.E_VALIDATION_ERROR'))
      } else setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!receipt || !confirm(t('receipts.confirmDelete', { label: receipt.label }))) return
    try {
      await api(`/receipts/${receipt.id}`, { method: 'DELETE' })
      navigate('/receipts')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const run = (fn: () => Promise<unknown>) => fn().catch((err) => setError(errorMessage(err)))
  const clientJobs = jobs.filter((j) => !form.customerId || j.customerId === form.customerId)

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <Link to="/receipts" className="text-sm text-brand hover:underline">
        ← {t('receipts.back')}
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">{isNew ? t('receipts.new') : `${t('receipts.one')} ${receipt?.label}`}</h1>
          {receipt && <StatusBadge kind="receipt" status={receipt.status} />}
        </div>
        {receipt && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => run(() => openPdf(`/receipts/${receipt.id}/pdf`))}>
              🖨 {t('estimates.actions.printPdf')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => run(() => downloadFile(`/receipts/${receipt.id}/pdf?download=1`, {}, `${receipt.label}.pdf`))}>
              ⬇ PDF
            </button>
            {receipt.status === 'signed' && (
              <button type="button" className="btn-danger" onClick={() => setVoiding(true)}>
                {t('estimates.actions.void')}
              </button>
            )}
          </div>
        )}
      </div>

      {receipt?.status === 'void' && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{t('estimates.voidedInfo', { date: formatDate(receipt.voidedAt), reason: receipt.voidReason })}</p>
      )}
      {receipt?.status === 'signed' && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t('receipts.signedInfo')}</p>}

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <Field label={`${t('receipts.fields.amount')} *`} error={fieldErrors.amount}>
          <input type="number" inputMode="decimal" min={0.01} step="0.01" required className="input text-lg font-semibold" value={form.amount} disabled={locked} onChange={(e) => set('amount', e.target.value)} />
        </Field>
        <Field label={t('receipts.fields.date')} error={fieldErrors.receiptDate}>
          <input type="date" className="input" required value={form.receiptDate} disabled={locked} onChange={(e) => set('receiptDate', e.target.value)} />
        </Field>
        <Field label={t('receipts.fields.clientName')} error={fieldErrors.clientName}>
          <input className="input" maxLength={200} value={form.clientName} disabled={locked} onChange={(e) => set('clientName', e.target.value)} />
        </Field>
        <Field label={t('receipts.fields.clientAddress')} error={fieldErrors.clientAddress}>
          <input className="input" maxLength={300} value={form.clientAddress} disabled={locked} onChange={(e) => set('clientAddress', e.target.value)} />
        </Field>
        <Field label={t('receipts.fields.description')} error={fieldErrors.description} className="sm:col-span-2">
          <input className="input" maxLength={2000} placeholder={t('receipts.descriptionPh')} value={form.description} disabled={locked} onChange={(e) => set('description', e.target.value)} />
          <TranslateButton className="mt-1" value={form.description} disabled={locked} onChange={(text) => set('description', text.slice(0, 2000))} />
        </Field>
        <Field label={t('receipts.fields.paymentMethod')} error={fieldErrors.paymentMethod}>
          <select className="input" value={form.paymentMethod} disabled={locked} onChange={(e) => set('paymentMethod', e.target.value as PaymentMethod | '')}>
            <option value="">—</option>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`receipts.methods.${m}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('receipts.fields.paymentReference')} error={fieldErrors.paymentReference} help={t('receipts.referenceHelp')}>
          <input className="input" maxLength={100} value={form.paymentReference} disabled={locked} onChange={(e) => set('paymentReference', e.target.value)} />
        </Field>
      </section>

      <details className="card p-5" open={Boolean(form.customerId || form.contractId || form.notes)}>
        <summary className="cursor-pointer font-semibold text-slate-900">{t('receipts.more')}</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('receipts.fields.contract')} error={fieldErrors.contractId}>
            <select className="input" value={form.contractId ?? ''} disabled={locked} onChange={(e) => chooseContract(e.target.value ? Number(e.target.value) : null)}>
              <option value="">—</option>
              {contracts.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label} · {k.clientName ?? ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('estimates.fields.customer')} error={fieldErrors.customerId}>
            <select className="input" value={form.customerId ?? ''} disabled={locked} onChange={(e) => chooseCustomer(e.target.value ? Number(e.target.value) : null)}>
              <option value="">—</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('estimates.fields.job')} error={fieldErrors.jobId}>
            <select className="input" value={form.jobId ?? ''} disabled={locked} onChange={(e) => set('jobId', e.target.value ? Number(e.target.value) : null)}>
              <option value="">—</option>
              {clientJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('contracts.fields.locale')}>
            <select className="input" value={form.locale} disabled={locked} onChange={(e) => set('locale', e.target.value as 'es' | 'en')}>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </Field>
          <Field label={t('estimates.fields.notes')} error={fieldErrors.notes} className="sm:col-span-2 lg:col-span-4">
            <textarea className="input" rows={2} maxLength={2000} value={form.notes} disabled={locked} onChange={(e) => set('notes', e.target.value)} />
            <TranslateButton className="mt-1" value={form.notes} disabled={locked} onChange={(text) => set('notes', text.slice(0, 2000))} />
          </Field>
        </div>
      </details>

      {receipt ? (
        <>
          <DocumentPhotos
            basePath={`/receipts/${receipt.id}`}
            photos={receipt.photos ?? []}
            editable={receipt.status !== 'void'}
            onChanged={async () => {
              const fresh = await api<Receipt>(`/receipts/${receipt.id}`)
              setReceipt((r) => (r ? { ...r, photos: fresh.photos } : r))
            }}
          />
          {receipt.status !== 'void' && (
            <DocumentSignatures<Receipt>
              basePath={`/receipts/${receipt.id}`}
              signatures={receipt.signatures}
              editable={!locked}
              clientName={form.clientName || receipt.clientName}
              onChanged={apply}
              beforeSign={async () => {
                if (!(await handleSave())) throw new Error(t('signatures.saveFirst'))
              }}
            />
          )}
        </>
      ) : (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{t('signatures.afterSaving')}</p>
      )}

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {!locked && (
        <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <div>
            {receipt && (
              <button type="button" className="btn-danger" onClick={remove}>
                {t('doc.delete')}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {notice && <span className="text-sm text-emerald-700">✓ {t('doc.saved')}</span>}
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? t('common.saving') : isNew ? t('receipts.create') : t('doc.save')}
            </button>
          </div>
        </div>
      )}
      {voiding && receipt && <VoidReceiptDialog receipt={receipt} onClose={() => setVoiding(false)} onDone={(r) => { setVoiding(false); apply(r) }} />}
    </form>
  )
}

function VoidReceiptDialog({ receipt, onClose, onDone }: { receipt: Receipt; onClose: () => void; onDone: (r: Receipt) => void }) {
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
      onDone(await api<Receipt>(`/receipts/${receipt.id}/void`, { method: 'POST', body: { reason } }))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={t('receipts.voidTitle', { label: receipt.label })} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="receipt-void-reason">
            {t('estimates.voidReason')} *
          </label>
          <textarea id="receipt-void-reason" className="input" rows={3} required minLength={3} maxLength={500} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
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
