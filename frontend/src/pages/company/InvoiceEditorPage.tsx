import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage, openPdf } from '../../lib/api'
import type { DocLine, Invoice, InvoiceStatus } from '../../lib/types'
import { formatDate } from '../../lib/format'
import Field from '../../components/Field'
import LinesEditor from '../../components/LinesEditor'
import StatusBadge from '../../components/StatusBadge'
import WhatsAppIcon from '../../components/WhatsAppIcon'
import { SendHistory, useDocumentSending } from '../../components/documents/DocumentSending'

/** Debe coincidir con TRANSITIONS de invoices_controller.ts */
const TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: ['issued', 'void'],
  issued: ['paid', 'void'],
  paid: ['issued'],
  void: [],
}

interface Form {
  issueDate: string
  dueDate: string
  termsText: string
  reminderText: string
  notes: string
  lines: DocLine[]
}

const toForm = (i: Invoice): Form => ({
  issueDate: i.issueDate,
  dueDate: i.dueDate ?? '',
  termsText: i.termsText ?? '',
  reminderText: i.reminderText ?? '',
  notes: i.notes ?? '',
  lines: i.lines ?? [],
})

export default function InvoiceEditorPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    api<Invoice>(`/invoices/${id}`)
      .then((i) => {
        setInvoice(i)
        setForm(toForm(i))
      })
      .catch((err) => setError(errorMessage(err)))
  }, [id])

  const editable = invoice?.status === 'draft'

  async function handleSave(e?: FormEvent) {
    e?.preventDefault()
    if (!form || !editable) return
    setSaving(true)
    setError(null)
    setNotice(false)
    setFieldErrors({})
    try {
      const saved = await api<Invoice>(`/invoices/${id}`, {
        method: 'PUT',
        body: {
          ...form,
          dueDate: form.dueDate || null,
          termsText: form.termsText || null,
          reminderText: form.reminderText || null,
          notes: form.notes || null,
        },
      })
      setInvoice(saved)
      setForm(toForm(saved))
      setNotice(true)
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setFieldErrors(err.fieldErrors)
        setError(t('errors.E_VALIDATION_ERROR'))
      } else setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(status: InvoiceStatus) {
    if (!invoice) return
    if (status === 'void' && !confirm(t('invoices.confirmVoid', { number: invoice.number }))) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api<Invoice>(`/invoices/${invoice.id}/status`, { method: 'POST', body: { status } })
      setInvoice(updated)
      setForm(toForm(updated))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!invoice || !confirm(t('invoices.confirmDelete', { number: invoice.number }))) return
    try {
      await api(`/invoices/${invoice.id}`, { method: 'DELETE' })
      navigate(invoice.estimateId ? `/estimates/${invoice.estimateId}` : '/invoices')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const [sentKey, setSentKey] = useState(0)
  const sending = useDocumentSending('invoice', () => setSentKey((n) => n + 1))

  async function showPdf() {
    if (!invoice) return
    try {
      await openPdf(`/invoices/${invoice.id}/pdf`)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  if (!invoice || !form) {
    return error ? (
      <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
    ) : (
      <p className="text-sm text-slate-500">{t('common.loading')}</p>
    )
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setNotice(false)
    setForm({ ...form, [key]: value })
  }

  const actionLabel = (s: InvoiceStatus) =>
    invoice.status === 'paid' && s === 'issued' ? t('invoices.actions.unpay') : t(`invoices.actions.${s}`)

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <Link to="/invoices" className="text-sm text-brand hover:underline">
        ← {t('invoices.back')}
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{t('invoices.editTitle', { number: invoice.number })}</h1>
            <StatusBadge kind="invoice" status={invoice.status} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {invoice.customer?.name} · {invoice.job?.name}
            {invoice.estimate && (
              <>
                {' · '}
                <Link to={`/estimates/${invoice.estimate.id}`} className="text-brand hover:underline">
                  {t('invoices.fromEstimate', { number: invoice.estimate.number })}
                </Link>
              </>
            )}
          </p>
          {invoice.paidAt && (
            <p className="mt-1 text-sm text-emerald-700">
              {t('invoices.fields.paidAt')}: {formatDate(invoice.paidAt.slice(0, 10))}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary" onClick={showPdf}>
            {t('doc.pdf')}
          </button>
          {invoice.status !== 'void' && (
            <>
              <button type="button" className="btn-secondary" onClick={() => sending.open.email([invoice.id])}>
                ✉ {t('sending.emailShort')}
              </button>
              <button type="button" className="btn-secondary inline-flex items-center gap-1.5" onClick={() => sending.open.whatsapp([invoice.id])}>
                <WhatsAppIcon className="size-4 text-[#25D366]" /> {t('sending.whatsappShort')}
              </button>
            </>
          )}
        </div>
      </div>

      {TRANSITIONS[invoice.status].length > 0 && (
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <span className="mr-1 text-sm text-slate-500">{t('estimates.changeStatus')}:</span>
          {TRANSITIONS[invoice.status].map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => changeStatus(s)}
              className={s === 'void' ? 'btn-danger px-3 py-1.5' : 'btn-primary px-3 py-1.5'}
            >
              {actionLabel(s)}
            </button>
          ))}
        </div>
      )}

      {!editable && <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">{t('invoices.locked')}</p>}

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <Field label={t('invoices.fields.issueDate')} error={fieldErrors.issueDate}>
          <input type="date" className="input" required value={form.issueDate} disabled={!editable} onChange={(e) => set('issueDate', e.target.value)} />
        </Field>
        <Field label={t('invoices.fields.dueDate')} error={fieldErrors.dueDate}>
          <input type="date" className="input" value={form.dueDate} disabled={!editable} onChange={(e) => set('dueDate', e.target.value)} />
        </Field>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-slate-900">{t('lines.title')}</h2>
        <LinesEditor lines={form.lines} onChange={(lines) => set('lines', lines)} readOnly={!editable} />
      </section>

      <section className="card grid gap-4 p-5 md:grid-cols-2">
        <Field label={t('estimates.fields.termsText')} error={fieldErrors.termsText}>
          <textarea className="input" rows={2} value={form.termsText} disabled={!editable} onChange={(e) => set('termsText', e.target.value)} />
        </Field>
        <Field label={t('estimates.fields.reminderText')} error={fieldErrors.reminderText}>
          <textarea className="input" rows={2} value={form.reminderText} disabled={!editable} onChange={(e) => set('reminderText', e.target.value)} />
        </Field>
        <Field label={t('estimates.fields.notes')} error={fieldErrors.notes} className="md:col-span-2">
          <textarea className="input" rows={3} value={form.notes} disabled={!editable} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </section>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <SendHistory type="invoice" documentId={invoice.id} refreshKey={sentKey} />

      {editable && (
        <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <button type="button" className="btn-danger" onClick={handleDelete}>
            {t('doc.delete')}
          </button>
          <div className="flex items-center gap-3">
            {notice && <span className="text-sm text-emerald-700">✓ {t('doc.saved')}</span>}
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? t('common.saving') : t('doc.save')}
            </button>
          </div>
        </div>
      )}
      {sending.dialogs}
    </form>
  )
}
