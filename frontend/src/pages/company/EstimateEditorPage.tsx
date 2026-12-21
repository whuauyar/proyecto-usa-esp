import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Customer, DocLine, Estimate, EstimateStatus, Job } from '../../lib/types'
import { formatDate, today } from '../../lib/format'
import { followHeaderDate } from '../../lib/lineDates'
import TranslateButton from '../../components/TranslateButton'
import Field from '../../components/Field'
import LinesEditor, { emptyLine } from '../../components/LinesEditor'
import StatusBadge from '../../components/StatusBadge'
import ActionsMenu from '../../components/estimates/ActionsMenu'
import { SendHistory, useDocumentSending } from '../../components/documents/DocumentSending'
import WhatsAppIcon from '../../components/WhatsAppIcon'
import { NumberDialog } from '../../components/estimates/EstimateDialogs'
import { canDelete, canEdit, canVoid, needsNumber, TRANSITIONS } from '../../components/estimates/estimateRules'
import { useEstimateActions } from '../../components/estimates/useEstimateActions'

interface Form {
  /** Cliente, dirección y obra se escriben; el servidor los busca por nombre o los crea */
  customerName: string
  address: string
  /** Se guarda en la ficha del cliente; lo propone "Enviar por correo" */
  customerEmail: string
  jobName: string
  number: number | ''
  issueDate: string
  validUntil: string
  termsText: string
  reminderText: string
  notes: string
  lines: DocLine[]
}

export default function EstimateEditorPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const isNew = !id
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [jobs, setJobs] = useState<Job[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const fromEstimate = (e: Estimate): Form => ({
    customerName: e.customer?.name ?? '',
    address: e.customer?.address ?? e.job?.address ?? '',
    customerEmail: e.customer?.email ?? '',
    jobName: e.job?.name ?? '',
    number: e.number ?? '',
    issueDate: e.issueDate,
    validUntil: e.validUntil ?? '',
    termsText: e.termsText ?? '',
    reminderText: e.reminderText ?? '',
    notes: e.notes ?? '',
    lines: e.lines ?? [],
  })

  // Carga inicial
  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        // Solo obras con cliente se pueden presupuestar
        const [jobList, customerList] = await Promise.all([api<Job[]>('/jobs'), api<Customer[]>('/customers')])
        if (cancelled) return
        setJobs(jobList.filter((j) => j.customerId))
        setCustomers(customerList)
        if (isNew) {
          // Desde una obra (?jobId=) se rellenan su cliente, dirección y nombre
          const jobId = Number(searchParams.get('jobId')) || 0
          const job = jobList.find((j) => j.id === jobId)
          const customer = customerList.find((c) => c.id === job?.customerId)
          const defaults = jobId
            ? await api<{ number: number; termsText: string | null; reminderText: string | null }>(
                `/estimates/defaults?jobId=${jobId}`
              )
            : { number: 1, termsText: null, reminderText: null }
          if (cancelled) return
          setEstimate(null)
          setForm({
            customerName: customer?.name ?? '',
            address: customer?.address ?? job?.address ?? '',
            customerEmail: customer?.email ?? '',
            jobName: job?.name ?? '',
            number: defaults.number,
            issueDate: today(),
            validUntil: '',
            termsText: defaults.termsText ?? '',
            reminderText: defaults.reminderText ?? '',
            notes: '',
            lines: [emptyLine(false, today())],
          })
        } else {
          const e = await api<Estimate>(`/estimates/${id}`)
          if (cancelled) return
          setEstimate(e)
          setForm(fromEstimate(e))
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err))
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [id, isNew, searchParams])

  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const matchCustomer = (name: string) => customers.find((c) => same(c.name, name))
  const matchJob = (customerName: string, jobName: string) => {
    const c = matchCustomer(customerName)
    return c ? jobs.find((j) => j.customerId === c.id && same(j.name, jobName)) : undefined
  }

  /** Nuevo invoice: número sugerido de la obra (si ya existe) o 1 para una obra nueva */
  async function suggestNumber(customerName: string, jobName: string) {
    if (!isNew) return
    const job = matchJob(customerName, jobName)
    try {
      const d = job ? await api<{ number: number }>(`/estimates/defaults?jobId=${job.id}`) : { number: 1 }
      setForm((f) => (f && same(f.jobName, jobName) && same(f.customerName, customerName) ? { ...f, number: d.number } : f))
    } catch {
      /* se mantiene el número actual */
    }
  }

  function changeCustomer(customerName: string) {
    if (!form) return
    setNotice(false)
    const c = matchCustomer(customerName)
    // Cliente existente: trae su dirección y su correo
    setForm({
      ...form,
      customerName,
      address: c ? (c.address ?? '') : form.address,
      customerEmail: c ? (c.email ?? '') : form.customerEmail,
    })
  }

  function changeJobName(jobName: string) {
    if (!form) return
    setNotice(false)
    setForm({ ...form, jobName })
    void suggestNumber(form.customerName, jobName)
  }

  const [numberFor, setNumberFor] = useState<EstimateStatus | null>(null)
  const [sentKey, setSentKey] = useState(0)
  const sending = useDocumentSending('estimate', () => {
    setSentKey((n) => n + 1)
    if (estimate) {
      api<Estimate>(`/estimates/${estimate.id}`)
        .then((e) => {
          // Solo cambian el estado y el número: no se pierden cambios sin guardar
          setEstimate(e)
          setForm((f) => (f ? { ...f, number: e.number ?? f.number } : f))
        })
        .catch(() => undefined)
    }
  })
  const { actions, itemsFor, dialogs, error: actionError } = useEstimateActions({
    onChanged: (e) => {
      setEstimate(e)
      setForm(fromEstimate(e))
    },
    onDeleted: () => navigate('/estimates'),
    send: { ...sending.open, email: (ids: number[]) => void openEmail(ids) },
  })
  // Solo borradores y enviados se editan; el resto, en solo lectura
  const locked = estimate !== null && !canEdit(estimate)

  /** Lo que se envía es lo guardado (también el correo del cliente): guarda antes si se puede editar */
  async function openEmail(ids: number[]) {
    if (!locked && !(await handleSave())) return
    sending.open.email(ids)
  }

  async function handleSave(e?: FormEvent) {
    e?.preventDefault()
    if (!form || locked) return
    setSaving(true)
    setError(null)
    setNotice(false)
    setFieldErrors({})
    const body = {
      ...form,
      address: form.address || null,
      customerEmail: form.customerEmail.trim() || null,
      number: form.number === '' ? undefined : form.number,
      validUntil: form.validUntil || null,
      termsText: form.termsText || null,
      reminderText: form.reminderText || null,
      notes: form.notes || null,
    }
    try {
      const saved = await api<Estimate>(isNew ? '/estimates' : `/estimates/${id}`, {
        method: isNew ? 'POST' : 'PUT',
        body,
      })
      setEstimate(saved)
      setForm(fromEstimate(saved))
      setNotice(true)
      if (isNew) navigate(`/estimates/${saved.id}`, { replace: true })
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

  async function changeStatus(status: EstimateStatus) {
    if (!estimate) return
    if (needsNumber(estimate, status)) {
      setNumberFor(status)
      return
    }
    setBusy(true)
    setError(null)
    try {
      setEstimate(await api<Estimate>(`/estimates/${estimate.id}/status`, { method: 'POST', body: { status } }))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function generateContract(kind: 'pre_contract' | 'contract') {
    if (!estimate) return
    setBusy(true)
    setError(null)
    try {
      const created = await api<{ id: number }>(`/estimates/${estimate.id}/contract`, { method: 'POST', body: { kind, contractDate: today() } })
      navigate(`/contracts/${created.id}`)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }



  if (!form) {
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
  // Las líneas que llevaban la fecha de la cabecera (o ninguna) la siguen
  const changeIssueDate = (issueDate: string) => {
    setNotice(false)
    setForm({ ...form, issueDate, lines: followHeaderDate(form.lines, form.issueDate, issueDate) })
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <Link to="/estimates" className="text-sm text-brand hover:underline">
        ← {t('estimates.back')}
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">
            {isNew ? t('estimates.newTitle') : t('estimates.editTitle', { number: estimate?.number !== null ? `#${estimate?.number}` : estimate?.label })}
          </h1>
          {estimate && <StatusBadge kind="estimate" status={estimate.status} />}
        </div>
        {estimate && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => actions.printPdf(estimate)}>
              🖨 {t('estimates.actions.printPdf')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => actions.downloadXlsx(estimate)}>
              ⬇ Excel
            </button>
            <button type="button" className="btn-secondary" onClick={() => actions.copy(estimate)}>
              ⧉ {t('estimates.actions.copy')}
            </button>
            {canVoid(estimate) && (
              <button type="button" className="btn-danger" onClick={() => actions.void(estimate)}>
                {t('estimates.actions.void')}
              </button>
            )}
            {estimate.status !== 'void' && (
              <>
                <button type="button" className="btn-secondary" onClick={() => void openEmail([estimate.id])}>
                  ✉ {t('sending.emailShort')}
                </button>
                <button type="button" className="btn-secondary inline-flex items-center gap-1.5" onClick={() => sending.open.whatsapp([estimate.id])}>
                  <WhatsAppIcon className="size-4 text-[#25D366]" /> {t('sending.whatsappShort')}
                </button>
              </>
            )}
            <ActionsMenu items={itemsFor(estimate, { inDetail: true })} />
            {(estimate.status === 'approved' || estimate.status === 'invoiced') && (
              <>
                <button type="button" className="btn-secondary" onClick={() => generateContract('pre_contract')} disabled={busy}>
                  📄 {t('contracts.generate.pre_contract')}
                </button>
                <button type="button" className="btn-secondary" onClick={() => generateContract('contract')} disabled={busy}>
                  📜 {t('contracts.generate.contract')}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {estimate?.sourceFile && (
        <p className="text-xs text-slate-500">{t('estimates.imported', { file: estimate.sourceFile })}</p>
      )}
      {estimate?.copiedFromId && (
        <p className="text-xs text-slate-500">
          <Link to={`/estimates/${estimate.copiedFromId}`} className="hover:underline">
            ↳ {t('estimates.copiedFrom')}
          </Link>
        </p>
      )}
      {estimate && estimate.number === null && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t('estimates.tempHint')}</p>
      )}
      {estimate?.status === 'void' && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
          {t('estimates.voidedInfo', { date: formatDate(estimate.voidedAt), reason: estimate.voidReason })}
        </p>
      )}
      {locked && estimate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-violet-50 p-3 text-sm text-violet-800">
          <span>
            {estimate.status === 'invoiced'
              ? t('estimates.locked')
              : t('estimates.readOnly', { status: t(`status.estimate.${estimate.status}`) })}
          </span>
          <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => actions.copy(estimate)}>
            ⧉ {t('estimates.actions.copy')}
          </button>
        </div>
      )}

      {estimate && TRANSITIONS[estimate.status].length > 0 && (
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <span className="mr-1 text-sm text-slate-500">{t('estimates.changeStatus')}:</span>
          {TRANSITIONS[estimate.status].map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => changeStatus(s)}
              className={s === 'approved' ? 'btn-primary px-3 py-1.5' : s === 'rejected' ? 'btn-danger px-3 py-1.5' : 'btn-secondary px-3 py-1.5'}
            >
              {t(estimate.status === 'invoiced' && s === 'approved' ? 'estimates.actions.backToApproved' : `estimates.actions.${s}`)}
            </button>
          ))}
        </div>
      )}

      {estimate?.invoices && estimate.invoices.length > 0 && (
        <div className="card p-3 text-sm">
          <span className="mr-2 text-slate-500">{t('estimates.invoicesOf')}:</span>
          {estimate.invoices.map((inv) => (
            <Link key={inv.id} to={`/invoices/${inv.id}`} className="mr-3 inline-flex items-center gap-1.5 text-brand hover:underline">
              #{inv.number} <StatusBadge kind="invoice" status={inv.status} />
            </Link>
          ))}
        </div>
      )}

      <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t('estimates.fields.customer')} error={fieldErrors.customerName} className="sm:col-span-2">
          <input
            className="input"
            list="invoice-customers"
            required
            value={form.customerName}
            disabled={locked}
            placeholder={t('estimates.customerHint')}
            onChange={(e) => changeCustomer(e.target.value)}
            onBlur={() => void suggestNumber(form.customerName, form.jobName)}
          />
          <datalist id="invoice-customers">
            {customers.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </Field>
        <Field label={t('estimates.fields.address')} error={fieldErrors.address} className="sm:col-span-2">
          <input className="input" value={form.address} disabled={locked} onChange={(e) => set('address', e.target.value)} />
        </Field>
        <Field label={t('common.customerEmail')} error={fieldErrors.customerEmail} help={t('common.customerEmailHint')} className="sm:col-span-2">
          <input
            className="input"
            type="email"
            maxLength={254}
            autoComplete="off"
            value={form.customerEmail}
            disabled={locked}
            onChange={(e) => set('customerEmail', e.target.value)}
          />
        </Field>
        <Field label={t('estimates.fields.job')} error={fieldErrors.jobName ?? fieldErrors.jobId} className="sm:col-span-2">
          <input
            className="input"
            list="invoice-jobs"
            required
            value={form.jobName}
            disabled={locked}
            placeholder={t('estimates.jobHint')}
            onChange={(e) => changeJobName(e.target.value)}
          />
          <datalist id="invoice-jobs">
            {jobs
              .filter((j) => j.customerId === matchCustomer(form.customerName)?.id)
              .map((j) => (
                <option key={j.id} value={j.name} />
              ))}
          </datalist>
        </Field>
        <Field label={t('estimates.fields.number')} error={fieldErrors.number}>
          {estimate && estimate.number === null ? (
            <input className="input font-mono" value={estimate.label} disabled title={t('estimates.tempHint')} />
          ) : (
            <input
              type="number"
              min={1}
              className="input"
              value={form.number}
              disabled={locked}
              onChange={(e) => set('number', e.target.value === '' ? '' : Number(e.target.value))}
            />
          )}
        </Field>
        <Field label={t('estimates.fields.issueDate')} error={fieldErrors.issueDate}>
          <input type="date" className="input" required value={form.issueDate} disabled={locked} onChange={(e) => changeIssueDate(e.target.value)} />
        </Field>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-slate-900">{t('lines.title')}</h2>
        <LinesEditor lines={form.lines} onChange={(lines) => set('lines', lines)} readOnly={locked} defaultDate={form.issueDate} />
        {Object.keys(fieldErrors).some((k) => k.startsWith('lines')) && (
          <p className="mt-2 text-sm text-red-600">{Object.entries(fieldErrors).find(([k]) => k.startsWith('lines'))?.[1]}</p>
        )}
      </section>

      <section className="card grid gap-4 p-5 md:grid-cols-2">
        <Field label={t('estimates.fields.termsText')} error={fieldErrors.termsText}>
          <textarea className="input" rows={2} value={form.termsText} disabled={locked} onChange={(e) => set('termsText', e.target.value)} />
          <TranslateButton className="mt-1" value={form.termsText} disabled={locked} onChange={(text) => set('termsText', text)} />
        </Field>
        <Field label={t('estimates.fields.reminderText')} error={fieldErrors.reminderText}>
          <textarea className="input" rows={2} value={form.reminderText} disabled={locked} onChange={(e) => set('reminderText', e.target.value)} />
          <TranslateButton className="mt-1" value={form.reminderText} disabled={locked} onChange={(text) => set('reminderText', text)} />
        </Field>
        <Field label={t('estimates.fields.notes')} error={fieldErrors.notes} className="md:col-span-2">
          <textarea className="input" rows={3} value={form.notes} disabled={locked} onChange={(e) => set('notes', e.target.value)} />
          <TranslateButton className="mt-1" value={form.notes} disabled={locked} onChange={(text) => set('notes', text)} />
        </Field>
      </section>

      {(error ?? actionError) && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error ?? actionError}</p>}

      {estimate && <SendHistory type="estimate" documentId={estimate.id} refreshKey={sentKey} />}

      {!locked && (
        <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <div>
            {estimate && canDelete(estimate) && (
              <button type="button" className="btn-danger" onClick={() => actions.remove(estimate)}>
                {t('doc.delete')}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {notice && <span className="text-sm text-emerald-700">✓ {t('doc.saved')}</span>}
            <button type="submit" className="btn-primary" disabled={saving || !form.customerName.trim() || !form.jobName.trim()}>
              {saving ? t('common.saving') : t('doc.save')}
            </button>
          </div>
        </div>
      )}
      {dialogs}
      {sending.dialogs}
      {numberFor && estimate && (
        <NumberDialog
          estimate={estimate}
          status={numberFor}
          onClose={() => setNumberFor(null)}
          onDone={(e) => {
            setNumberFor(null)
            setEstimate(e)
            setForm(fromEstimate(e))
          }}
        />
      )}
    </form>
  )
}
