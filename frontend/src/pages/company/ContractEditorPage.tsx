import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import type { Contract, ContractKind, ContractPayment, ContractStatus, Customer, Job, PaymentKind } from '../../lib/types'
import { formatDate, money, round2, today } from '../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import TranslateButton from '../../components/TranslateButton'
import Field from '../../components/Field'
import StatusBadge from '../../components/StatusBadge'
import ActionsMenu from '../../components/estimates/ActionsMenu'
import { useContractActions } from '../../components/contracts/useContractActions'
import DocumentPhotos from '../../components/photos/DocumentPhotos'
import { SendHistory, useDocumentSending } from '../../components/documents/DocumentSending'
import WhatsAppIcon from '../../components/WhatsAppIcon'
import DocumentSignatures from '../../components/signatures/DocumentSignatures'
import { canConvert, canDeleteContract, canEditContract, canVoidContract, CONTRACT_TRANSITIONS } from '../../components/contracts/contractRules'

interface Form {
  customerId: number | null
  jobId: number | null
  contractDate: string
  locale: 'es' | 'en'
  clientName: string
  clientPhone: string
  clientAddress: string
  /** Se guarda en la ficha del cliente; lo propone "Enviar por correo" */
  customerEmail: string
  contractorName: string
  contractorPhone: string
  contractorAddress: string
  contractorRegistration: string
  scopeDescription: string
  totalPrice: string
  startDate: string
  endDate: string
  terminationNoticeDays: string
  notes: string
  payments: ContractPayment[]
}

const PAYMENT_KINDS: PaymentKind[] = ['deposit', 'progress', 'final']
const s = (v: string | null | undefined) => v ?? ''
const cents = (n: number) => Math.round(n * 100)

const toForm = (c: Contract): Form => ({
  customerId: c.customerId,
  jobId: c.jobId,
  contractDate: c.contractDate,
  locale: c.locale,
  clientName: s(c.clientName),
  clientPhone: s(c.clientPhone),
  clientAddress: s(c.clientAddress),
  customerEmail: s(c.customer?.email),
  contractorName: s(c.contractorName),
  contractorPhone: s(c.contractorPhone),
  contractorAddress: s(c.contractorAddress),
  contractorRegistration: s(c.contractorRegistration),
  scopeDescription: s(c.scopeDescription),
  totalPrice: c.totalPrice === null ? '' : String(c.totalPrice),
  startDate: s(c.startDate),
  endDate: s(c.endDate),
  terminationNoticeDays: c.terminationNoticeDays === null ? '' : String(c.terminationNoticeDays),
  notes: s(c.notes),
  payments: c.payments ?? [],
})

const addressOf = (c: Customer) => [c.address, c.cityStateZip].filter(Boolean).join(', ')

/** Editor de pre-contrato / contrato: partes, alcance, precio con pagos dinámicos, plazos y estado */
export default function ContractEditorPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const isNew = !id
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { company } = useAuth()

  const [contract, setContract] = useState<Contract | null>(null)
  const [kind, setKind] = useState<ContractKind>(params.get('kind') === 'pre_contract' ? 'pre_contract' : 'contract')
  const [form, setForm] = useState<Form | null>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const [cs, js] = await Promise.all([api<Customer[]>('/customers'), api<Job[]>('/jobs')])
        if (cancelled) return
        setCustomers(cs)
        setJobs(js)
        if (isNew) {
          setContract(null)
          setForm({
            customerId: null,
            jobId: null,
            contractDate: today(),
            locale: (company?.defaultLocale as 'es' | 'en') ?? 'en',
            clientName: '',
            clientPhone: '',
            clientAddress: '',
            customerEmail: '',
            contractorName: company?.legalName || company?.name || '',
            contractorPhone: s(company?.phone),
            contractorAddress: s(company?.address),
            contractorRegistration: s(company?.registrationNumber),
            scopeDescription: '',
            totalPrice: '',
            startDate: '',
            endDate: '',
            terminationNoticeDays: '7',
            notes: '',
            payments: [],
          })
        } else {
          const c = await api<Contract>(`/contracts/${id}`)
          if (cancelled) return
          setContract(c)
          setKind(c.kind)
          setForm(toForm(c))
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

  const apply = (c: Contract) => {
    setContract(c)
    setForm(toForm(c))
  }
  const { actions, itemsFor, dialogs, error: actionError } = useContractActions({
    onChanged: apply,
    onDeleted: () => navigate(`/contracts?kind=${kind}`),
  })
  const locked = contract !== null && !canEditContract(contract)

  const total = form && form.totalPrice !== '' ? Number(form.totalPrice) : null
  const paid = useMemo(() => (form ? form.payments.reduce((sum, p) => sum + cents(p.amount ?? 0), 0) / 100 : 0), [form])
  const balanced = !form || form.payments.length === 0 || (total !== null && cents(paid) === cents(total))

  // Enviar por correo (PDF adjunto) o WhatsApp (enlace al PDF); al terminar se recarga el estado
  const [sentKey, setSentKey] = useState(0)
  const sending = useDocumentSending('contract', async () => {
    setSentKey((n) => n + 1)
    if (contract) apply(await api<Contract>(`/contracts/${contract.id}`))
  })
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
            ...(c ? { clientName: c.name, clientPhone: s(c.phone), clientAddress: addressOf(c), customerEmail: s(c.email) } : {}),
          }
        : f
    )
  }
  function chooseJob(jobId: number | null) {
    const job = jobs.find((j) => j.id === jobId)
    if (job?.customerId && job.customerId !== form!.customerId) chooseCustomer(job.customerId)
    set('jobId', jobId)
  }

  const setPayment = (i: number, patch: Partial<ContractPayment>) =>
    set(
      'payments',
      form.payments.map((p, idx) => (idx === i ? { ...p, ...patch } : p))
    )
  const setPercent = (i: number, value: string) => {
    const percent = value === '' ? null : Number(value)
    setPayment(i, { percent, amount: percent !== null && total !== null ? round2((total * percent) / 100) : form.payments[i].amount })
  }
  const addPayment = (kind: PaymentKind) => set('payments', [...form.payments, { kind, amount: null, percent: null, milestone: null, dueCondition: null }])
  const fillRemainder = () => {
    if (total === null) return
    const others = form.payments.slice(0, -1).reduce((sum, p) => sum + (p.amount ?? 0), 0)
    const last = form.payments.length - 1
    if (last >= 0) setPayment(last, { amount: round2(total - others), percent: null })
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
      ...(isNew ? { kind } : {}),
      customerId: form.customerId,
      jobId: form.jobId,
      contractDate: form.contractDate,
      locale: form.locale,
      clientName: nul(form.clientName),
      clientPhone: nul(form.clientPhone),
      clientAddress: nul(form.clientAddress),
      customerEmail: nul(form.customerEmail),
      contractorName: nul(form.contractorName),
      contractorPhone: nul(form.contractorPhone),
      contractorAddress: nul(form.contractorAddress),
      contractorRegistration: nul(form.contractorRegistration),
      scopeDescription: nul(form.scopeDescription),
      totalPrice: form.totalPrice === '' ? null : Number(form.totalPrice),
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      terminationNoticeDays: form.terminationNoticeDays === '' ? null : Number(form.terminationNoticeDays),
      notes: nul(form.notes),
      payments: form.payments.map((p) => ({ ...p, milestone: p.milestone || null, dueCondition: p.dueCondition || null })),
    }
    try {
      const saved = await api<Contract>(isNew ? '/contracts' : `/contracts/${id}`, { method: isNew ? 'POST' : 'PUT', body })
      apply(saved)
      setNotice(true)
      if (isNew) navigate(`/contracts/${saved.id}`, { replace: true })
      return saved
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setFieldErrors(err.fieldErrors)
        setError(err.fieldErrors.payments ?? t('errors.E_VALIDATION_ERROR'))
      } else setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(status: ContractStatus) {
    if (!contract) return
    if (status === 'signed') return actions.sign(contract)
    setBusy(true)
    setError(null)
    try {
      // Guarda antes los cambios pendientes para que el documento emitido sea el que se ve
      if (!locked) await handleSave()
      apply(await api<Contract>(`/contracts/${contract.id}/status`, { method: 'POST', body: { status } }))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const clientJobs = jobs.filter((j) => !form.customerId || j.customerId === form.customerId)
  const title = isNew ? t(`contracts.new.${kind}`) : `${t(`contracts.kinds.${kind}`)} ${contract?.label}`
  const backTo = `/contracts?kind=${kind}`

  async function openSend(channel: 'email' | 'whatsapp') {
    if (!contract) return
    // Lo que se envía es lo guardado: guarda antes los cambios pendientes
    if (!locked && !(await handleSave())) return
    sending.open[channel]([contract.id])
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <Link to={backTo} className="text-sm text-brand hover:underline">
        ← {t('contracts.back')}
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          {contract && <StatusBadge kind="contract" status={contract.status} />}
          {contract?.signedAt && <span className="text-sm text-slate-500">{t('contracts.signedOn', { date: formatDate(contract.signedAt) })}</span>}
        </div>
        {contract && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => actions.printPdf(contract)}>
              🖨 {t('estimates.actions.printPdf')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => actions.downloadPdf(contract)}>
              ⬇ PDF
            </button>
            {contract.status !== 'void' && (
              <>
                <button type="button" className="btn-secondary" onClick={() => openSend('email')}>
                  ✉ {t('sending.emailShort')}
                </button>
                <button type="button" className="btn-secondary inline-flex items-center gap-1.5" onClick={() => openSend('whatsapp')}>
                  <WhatsAppIcon className="size-4 text-[#25D366]" /> {t('sending.whatsappShort')}
                </button>
              </>
            )}
            {canConvert(contract) && (
              <button type="button" className="btn-primary" onClick={() => actions.convert(contract)}>
                {t('contracts.actions.convert')}
              </button>
            )}
            {canVoidContract(contract) && (
              <button type="button" className="btn-danger" onClick={() => actions.void(contract)}>
                {t('estimates.actions.void')}
              </button>
            )}
            <ActionsMenu items={itemsFor(contract, { inDetail: true })} />
          </div>
        )}
      </div>

      {contract && (contract.estimate || contract.fromContract || contract.copiedFromId) && (
        <p className="flex flex-wrap gap-4 text-xs text-slate-500">
          {contract.estimate && (
            <Link to={`/estimates/${contract.estimate.id}`} className="hover:underline">
              ↳ {t('contracts.fromEstimate', { number: contract.estimate.number ?? '—' })}
            </Link>
          )}
          {contract.fromContract && (
            <Link to={`/contracts/${contract.fromContract.id}`} className="hover:underline">
              ↳ {t('contracts.fromPreContract', { label: contract.fromContract.label })}
            </Link>
          )}
          {contract.copiedFromId && (
            <Link to={`/contracts/${contract.copiedFromId}`} className="hover:underline">
              ↳ {t('estimates.copiedFrom')}
            </Link>
          )}
        </p>
      )}
      {contract && contract.number === null && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t('contracts.tempHint')}</p>}
      {contract?.clausesLocked && !locked && <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-800">{t('contracts.clausesLocked')}</p>}
      {contract?.status === 'void' && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{t('estimates.voidedInfo', { date: formatDate(contract.voidedAt), reason: contract.voidReason })}</p>
      )}
      {locked && contract && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-violet-50 p-3 text-sm text-violet-800">
          <span>{t('estimates.readOnly', { status: t(`status.contract.${contract.status}`) })}</span>
          <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => actions.copy(contract)}>
            ⧉ {t('estimates.actions.copy')}
          </button>
        </div>
      )}

      {contract && CONTRACT_TRANSITIONS[contract.status].length > 0 && (
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <span className="mr-1 text-sm text-slate-500">{t('estimates.changeStatus')}:</span>
          {CONTRACT_TRANSITIONS[contract.status].map((st) => (
            <button key={st} type="button" disabled={busy} onClick={() => changeStatus(st)} className={st === 'signed' ? 'btn-primary px-3 py-1.5' : 'btn-secondary px-3 py-1.5'}>
              {st === 'signed' ? `✍ ${t('contracts.actions.sign')}` : t(`contracts.actions.${st}`)}
            </button>
          ))}
        </div>
      )}

      {/* Datos generales */}
      <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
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
          <select className="input" value={form.jobId ?? ''} disabled={locked} onChange={(e) => chooseJob(e.target.value ? Number(e.target.value) : null)}>
            <option value="">—</option>
            {clientJobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('contracts.fields.contractDate')} error={fieldErrors.contractDate}>
          <input type="date" className="input" required value={form.contractDate} disabled={locked} onChange={(e) => set('contractDate', e.target.value)} />
        </Field>
        <Field label={t('contracts.fields.locale')} help={t('contracts.localeHelp')}>
          <select className="input" value={form.locale} disabled={locked} onChange={(e) => set('locale', e.target.value as 'es' | 'en')}>
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
        </Field>
      </section>

      {/* Partes */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold text-slate-900">{t('contracts.client')}</h2>
          <Field label={t('contracts.fields.fullName')} error={fieldErrors.clientName}>
            <input className="input" maxLength={200} value={form.clientName} disabled={locked} onChange={(e) => set('clientName', e.target.value)} />
          </Field>
          <Field label={t('contracts.fields.phone')} error={fieldErrors.clientPhone}>
            <input className="input" maxLength={30} value={form.clientPhone} disabled={locked} onChange={(e) => set('clientPhone', e.target.value)} />
          </Field>
          <Field label={t('contracts.fields.address')} error={fieldErrors.clientAddress}>
            <input className="input" maxLength={300} value={form.clientAddress} disabled={locked} onChange={(e) => set('clientAddress', e.target.value)} />
          </Field>
          <Field label={t('common.customerEmail')} error={fieldErrors.customerEmail} help={t('common.customerEmailHint')}>
            <input className="input" type="email" maxLength={254} autoComplete="off" value={form.customerEmail} disabled={locked} onChange={(e) => set('customerEmail', e.target.value)} />
          </Field>
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold text-slate-900">{t('contracts.contractor')}</h2>
          <Field label={t('contracts.fields.fullName')} error={fieldErrors.contractorName}>
            <input className="input" maxLength={200} value={form.contractorName} disabled={locked} onChange={(e) => set('contractorName', e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('contracts.fields.phone')} error={fieldErrors.contractorPhone}>
              <input className="input" maxLength={30} value={form.contractorPhone} disabled={locked} onChange={(e) => set('contractorPhone', e.target.value)} />
            </Field>
            <Field label={t('contracts.fields.registration')} error={fieldErrors.contractorRegistration}>
              <input className="input" maxLength={50} value={form.contractorRegistration} disabled={locked} onChange={(e) => set('contractorRegistration', e.target.value)} />
            </Field>
          </div>
          <Field label={t('contracts.fields.address')} error={fieldErrors.contractorAddress}>
            <input className="input" maxLength={300} value={form.contractorAddress} disabled={locked} onChange={(e) => set('contractorAddress', e.target.value)} />
          </Field>
        </section>
      </div>

      {/* 1. Alcance */}
      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-slate-900">1. {t('contracts.scope')}</h2>
        <Field label={t('contracts.fields.scopeDescription')} error={fieldErrors.scopeDescription} help={t('contracts.blankHint')}>
          <textarea className="input min-h-32" maxLength={10000} value={form.scopeDescription} disabled={locked} onChange={(e) => set('scopeDescription', e.target.value)} />
          <TranslateButton className="mt-1" value={form.scopeDescription} disabled={locked} onChange={(text) => set('scopeDescription', text)} />
        </Field>
      </section>

      {/* 2. Precio y pagos */}
      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-slate-900">2. {t('contracts.price')}</h2>
        <Field label={t('contracts.fields.totalPrice')} error={fieldErrors.totalPrice} className="max-w-xs">
          <input type="number" min={0} step="0.01" className="input" value={form.totalPrice} disabled={locked} onChange={(e) => set('totalPrice', e.target.value)} />
        </Field>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="py-1.5 pr-2">{t('contracts.payments.kind')}</th>
                <th className="w-20 py-1.5 pr-2">%</th>
                <th className="w-32 py-1.5 pr-2">{t('contracts.payments.amount')}</th>
                <th className="py-1.5 pr-2">{t('contracts.payments.milestone')}</th>
                <th className="py-1.5 pr-2">{t('contracts.payments.dueCondition')}</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {form.payments.map((p, i) => (
                <tr key={i} className="align-top">
                  <td className="py-1 pr-2">
                    <select className="input" value={p.kind} disabled={locked} onChange={(e) => setPayment(i, { kind: e.target.value as PaymentKind })}>
                      {PAYMENT_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {t(`contracts.payments.kinds.${k}`)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1 pr-2">
                    <input type="number" min={0} max={100} step="0.01" className="input" value={p.percent ?? ''} disabled={locked} onChange={(e) => setPercent(i, e.target.value)} aria-label="%" />
                  </td>
                  <td className="py-1 pr-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      className="input"
                      value={p.amount ?? ''}
                      disabled={locked}
                      aria-label={t('contracts.payments.amount')}
                      onChange={(e) => setPayment(i, { amount: e.target.value === '' ? null : Number(e.target.value), percent: null })}
                    />
                  </td>
                  <td className="py-1 pr-2">
                    <input className="input" maxLength={200} value={p.milestone ?? ''} disabled={locked || p.kind !== 'progress'} placeholder={p.kind === 'progress' ? t('contracts.payments.milestonePh') : ''} onChange={(e) => setPayment(i, { milestone: e.target.value })} />
                    <TranslateButton className="mt-1" value={p.milestone} disabled={locked || p.kind !== 'progress'} onChange={(text) => setPayment(i, { milestone: text.slice(0, 200) })} />
                  </td>
                  <td className="py-1 pr-2">
                    <input className="input" maxLength={200} value={p.dueCondition ?? ''} disabled={locked} placeholder={t(`contracts.payments.due.${p.kind}`)} onChange={(e) => setPayment(i, { dueCondition: e.target.value })} />
                    <TranslateButton className="mt-1" value={p.dueCondition} disabled={locked} onChange={(text) => setPayment(i, { dueCondition: text.slice(0, 200) })} />
                  </td>
                  <td className="py-1 text-right">
                    {!locked && (
                      <button type="button" className="rounded px-2 py-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('contracts.payments.remove')} onClick={() => set('payments', form.payments.filter((_, idx) => idx !== i))}>
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!locked && (
          <div className="flex flex-wrap gap-2">
            {PAYMENT_KINDS.map((k) => (
              <button key={k} type="button" className="btn-secondary px-3 py-1.5" onClick={() => addPayment(k)}>
                + {t(`contracts.payments.kinds.${k}`)}
              </button>
            ))}
            {form.payments.length > 0 && total !== null && !balanced && (
              <button type="button" className="btn-secondary px-3 py-1.5" onClick={fillRemainder}>
                {t('contracts.payments.fillRemainder')}
              </button>
            )}
          </div>
        )}
        {form.payments.length === 0 ? (
          <p className="text-sm text-slate-500">{t('contracts.payments.none')}</p>
        ) : (
          <p role="status" className={`rounded-lg p-3 text-sm ${balanced ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
            {balanced ? '✓ ' : '⚠️ '}
            {t('contracts.payments.sum', { paid: money(paid), total: total === null ? '—' : money(total) })}
            {!balanced && total !== null && ` · ${t('contracts.payments.diff', { diff: money(round2(total - paid)) })}`}
          </p>
        )}
      </section>

      {/* 3 y 5. Plazos y terminación */}
      <section className="card grid gap-4 p-5 sm:grid-cols-3">
        <h2 className="font-semibold text-slate-900 sm:col-span-3">3. {t('contracts.timeline')} · 5. {t('contracts.termination')}</h2>
        <Field label={t('contracts.fields.startDate')} error={fieldErrors.startDate}>
          <input type="date" className="input" value={form.startDate} disabled={locked} onChange={(e) => set('startDate', e.target.value)} />
        </Field>
        <Field label={t('contracts.fields.endDate')} error={fieldErrors.endDate}>
          <input type="date" className="input" min={form.startDate || undefined} value={form.endDate} disabled={locked} onChange={(e) => set('endDate', e.target.value)} />
        </Field>
        <Field label={t('contracts.fields.terminationNoticeDays')} error={fieldErrors.terminationNoticeDays}>
          <input type="number" min={0} max={365} className="input" value={form.terminationNoticeDays} disabled={locked} onChange={(e) => set('terminationNoticeDays', e.target.value)} />
        </Field>
        <p className="text-xs text-slate-500 sm:col-span-3">
          {t('contracts.clausesHelp')}{' '}
          <Link to="/dashboard/document-texts" className="text-brand hover:underline">
            {t('documentTexts.title')}
          </Link>
        </p>
      </section>

      <section className="card p-5">
        <Field label={t('estimates.fields.notes')} error={fieldErrors.notes}>
          <textarea className="input" rows={2} maxLength={5000} value={form.notes} disabled={locked} onChange={(e) => set('notes', e.target.value)} />
          <TranslateButton className="mt-1" value={form.notes} disabled={locked} onChange={(text) => set('notes', text)} />
        </Field>
      </section>

      {/* Fotos Antes/Después y firmas en pantalla (en el teléfono, con la cámara y el dedo) */}
      {contract ? (
        <>
          <DocumentPhotos
            basePath={`/contracts/${contract.id}`}
            photos={contract.photos ?? []}
            editable={contract.status !== 'void'}
            onChanged={async () => {
              const fresh = await api<Contract>(`/contracts/${contract.id}`)
              setContract((c) => (c ? { ...c, photos: fresh.photos } : c))
            }}
          />
          {contract.status !== 'void' && (
            <DocumentSignatures<Contract>
              basePath={`/contracts/${contract.id}`}
              signatures={contract.signatures}
              editable={!locked}
              clientName={form.clientName || contract.clientName}
              onChanged={apply}
              beforeSign={async () => {
                // Lo que se firma es lo que se ve: guarda antes los cambios pendientes
                if (!(await handleSave())) throw new Error(t('signatures.saveFirst'))
              }}
            />
          )}
        </>
      ) : (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{t('signatures.afterSaving')}</p>
      )}

      {(error ?? actionError) && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error ?? actionError}</p>}

      {contract && <SendHistory type="contract" documentId={contract.id} refreshKey={sentKey} />}
      {sending.dialogs}

      {!locked && (
        <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <div>
            {contract && canDeleteContract(contract) && (
              <button type="button" className="btn-danger" onClick={() => actions.remove(contract)}>
                {t('doc.delete')}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {notice && <span className="text-sm text-emerald-700">✓ {t('doc.saved')}</span>}
            <button type="submit" className="btn-primary" disabled={saving || !balanced}>
              {saving ? t('common.saving') : t('doc.save')}
            </button>
          </div>
        </div>
      )}
      {dialogs}
    </form>
  )
}
