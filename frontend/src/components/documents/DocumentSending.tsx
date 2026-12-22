import { useCallback, useEffect, useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Modal from '../Modal'
import WhatsAppIcon from '../WhatsAppIcon'
import TranslateButton from '../TranslateButton'
import { api, ApiError, errorMessage } from '../../lib/api'
import { checkEmailList } from '../../lib/email'
import { formatDate, money } from '../../lib/format'
import { useAuth } from '../../auth/AuthContext'

export type SendableType = 'estimate' | 'invoice' | 'contract' | 'receipt'

interface SetupGroup {
  customerId: number | null
  customerName: string | null
  email: string | null
  phone: string | null
  phoneValid: boolean
  documents: { id: number; label: string; total: number; status: string }[]
}
interface Setup {
  mail: { canSend: boolean; provider: string; missing: string[] }
  templates: { locale: string; emailSubject: string; emailBody: string; whatsappBody: string }
  groups: SetupGroup[]
  skipped: { id: number; label: string; reason: string }[]
}
interface EmailResult {
  customerId: number | null
  customerName: string | null
  to: string[]
  labels: string[]
  status: 'sent' | 'failed'
  error: string | null
}
interface Chat {
  customerId: number | null
  customerName: string | null
  phone: string
  labels: string[]
  documentIds: number[]
  text: string
  url: string
}

const groupKey = (g: { customerId: number | null }) => String(g.customerId ?? 0)
const groupTotal = (g: SetupGroup) => g.documents.reduce((s, d) => s + Number(d.total || 0), 0)

function useSetup(type: SendableType, ids: number[]) {
  const [setup, setSetup] = useState<Setup | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    api<Setup>('/document-sends/setup', { method: 'POST', body: { type, ids } })
      .then(setSetup)
      .catch((err) => setError(errorMessage(err)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, ids.join(',')])
  return { setup, error }
}

function GroupHeader({ group, type }: { group: SetupGroup; type: SendableType }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <span className="font-medium text-slate-900">{group.customerName ?? t('sending.noCustomer')}</span>
      <span className="text-xs text-slate-500">
        {t(`sending.docs.${type}`, { count: group.documents.length })}: {group.documents.map((d) => d.label).join(', ')} ·{' '}
        {money(groupTotal(group))}
      </span>
    </div>
  )
}

function Skipped({ setup }: { setup: Setup }) {
  const { t } = useTranslation()
  if (!setup.skipped.length) return null
  return (
    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
      {t('sending.skippedVoid', { list: setup.skipped.map((s) => s.label).join(', ') })}
    </p>
  )
}

function Variables() {
  const { t } = useTranslation()
  return <p className="text-xs text-slate-500">{t('sending.variables')}</p>
}

/* ───────────── Correo ───────────── */

/** Uno o varios correos separados por coma; el error sale bajo el campo al salir de él o al enviar */
function EmailListField({
  label,
  value,
  onChange,
  required = false,
  showError,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  showError: boolean
  placeholder: string
}) {
  const { t } = useTranslation()
  const [touched, setTouched] = useState(false)
  const errorId = useId()
  const problem = checkEmailList(value, { required })
  let error: string | null = null
  if (problem && (showError || (touched && problem.kind !== 'required'))) {
    if (problem.kind === 'required') error = t('validation.required')
    else if (problem.kind === 'max') error = t('validation.emailListMax', { max: problem.max })
    else error = t('validation.emailInvalid', { email: problem.email })
  }
  return (
    <label className="block">
      <span className="label">
        {label}
        {required && ' *'}
      </span>
      <input
        className={`input ${error ? 'border-red-500' : ''}`}
        type="text"
        inputMode="email"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setTouched(true)}
      />
      {error && (
        <span id={errorId} role="alert" className="mt-1 block text-xs text-red-600">
          {error}
        </span>
      )}
    </label>
  )
}

export function EmailDialog({
  type,
  ids,
  onClose,
  onDone,
}: {
  type: SendableType
  ids: number[]
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { setup, error: loadError } = useSetup(type, ids)
  const [to, setTo] = useState<Record<string, string>>({})
  const [save, setSave] = useState<Record<string, boolean>>({})
  const [cc, setCc] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<EmailResult[] | null>(null)
  const [attempted, setAttempted] = useState(false)

  useEffect(() => {
    if (!setup) return
    setTo(Object.fromEntries(setup.groups.map((g) => [groupKey(g), g.email ?? ''])))
    setSubject(setup.templates.emailSubject)
    setBody(setup.templates.emailBody)
  }, [setup])

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation()
    if (!setup) return
    // No se envía nada mientras haya un correo con formato incorrecto
    const invalid =
      checkEmailList(cc) !== null || setup.groups.some((g) => checkEmailList(to[groupKey(g)] ?? '', { required: true }) !== null)
    if (invalid) {
      setAttempted(true)
      const form = ev.currentTarget as HTMLFormElement
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ results: EmailResult[] }>('/document-sends/email', {
        method: 'POST',
        body: {
          type,
          ids,
          recipients: setup.groups.map((g) => ({
            customerId: g.customerId,
            to: to[groupKey(g)] ?? '',
            saveToCustomer: !g.email && Boolean(save[groupKey(g)]),
          })),
          cc: cc.trim() || undefined,
          subject,
          body,
        },
      })
      setResults(res.results)
      onDone()
    } catch (err) {
      setError((err instanceof ApiError && Object.values(err.fieldErrors)[0]) || errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t('sending.emailTitle')} onClose={onClose} wide>
      {loadError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
      {!setup && !loadError && <p className="text-sm text-slate-500">{t('common.loading')}</p>}
      {setup && !setup.mail.canSend && (
        <div role="alert" className="space-y-2 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">{t('sending.mailNotConfigured')}</p>
          {user?.role === 'superadmin' ? (
            <Link to="/admin/email" className="font-medium text-brand underline">
              {t('sending.openEmailDelivery')}
            </Link>
          ) : (
            <p>{t('sending.askAdmin')}</p>
          )}
        </div>
      )}
      {setup && setup.mail.canSend && results && (
        <div className="space-y-3">
          {results.map((r) => (
            <div
              key={String(r.customerId)}
              className={`rounded-lg p-3 text-sm ${r.status === 'sent' ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-800'}`}
            >
              <p className="font-medium">
                {r.status === 'sent' ? '✓' : '✕'} {r.customerName} — {r.labels.join(', ')}
              </p>
              <p className="text-xs">{r.status === 'sent' ? t('sending.sentTo', { to: r.to.join(', ') }) : r.error}</p>
            </div>
          ))}
          <div className="flex justify-end">
            <button type="button" className="btn-primary" onClick={onClose}>
              {t('common.close')}
            </button>
          </div>
        </div>
      )}
      {setup && setup.mail.canSend && !results && (
        <form onSubmit={submit} className="space-y-4">
          <Skipped setup={setup} />
          {setup.groups.length > 1 && <p className="text-sm text-slate-600">{t('sending.oneEmailPerCustomer', { count: setup.groups.length })}</p>}
          {setup.groups.map((g) => {
            const k = groupKey(g)
            return (
              <div key={k} className="space-y-2 rounded-lg border border-slate-200 p-3">
                <GroupHeader group={g} type={type} />
                <EmailListField
                  label={t('sending.to')}
                  required
                  showError={attempted}
                  placeholder="name@example.com, other@example.com"
                  value={to[k] ?? ''}
                  onChange={(value) => setTo((v) => ({ ...v, [k]: value }))}
                />
                {!g.email && (
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" className="size-4" checked={Boolean(save[k])} onChange={(e) => setSave((v) => ({ ...v, [k]: e.target.checked }))} />
                    {t('sending.saveEmail')}
                  </label>
                )}
              </div>
            )
          })}
          <EmailListField label="CC" showError={attempted} placeholder={t('sending.optional')} value={cc} onChange={setCc} />
          <label className="block">
            <span className="label">{t('sending.subject')}</span>
            <input className="input" maxLength={300} value={subject} onChange={(e) => setSubject(e.target.value)} />
            <TranslateButton className="mt-1" value={subject} onChange={(text) => setSubject(text.slice(0, 300))} />
          </label>
          <label className="block">
            <span className="label">{t('sending.message')}</span>
            <textarea className="input min-h-40" maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} />
            <TranslateButton className="mt-1" value={body} onChange={(text) => setBody(text.slice(0, 10000))} />
          </label>
          <Variables />
          <p className="text-xs text-slate-500">{t(`sending.hint.${type}`)}</p>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn-primary" disabled={busy || setup.groups.length === 0}>
              ✉ {busy ? t('sending.sending') : t('sending.send')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

/* ───────────── WhatsApp ───────────── */

export function WhatsAppDialog({
  type,
  ids,
  onClose,
  onDone,
}: {
  type: SendableType
  ids: number[]
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { setup, error: loadError } = useSetup(type, ids)
  const [phones, setPhones] = useState<Record<string, string>>({})
  const [save, setSave] = useState<Record<string, boolean>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [chats, setChats] = useState<Chat[] | null>(null)
  const [opened, setOpened] = useState<Set<string>>(new Set())
  const [marked, setMarked] = useState(false)

  useEffect(() => {
    if (!setup) return
    setPhones(Object.fromEntries(setup.groups.map((g) => [groupKey(g), g.phone ?? ''])))
    setMessage(setup.templates.whatsappBody)
  }, [setup])

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation()
    if (!setup) return
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ chats: Chat[] }>('/document-sends/whatsapp', {
        method: 'POST',
        body: {
          type,
          ids,
          phones: setup.groups.map((g) => ({
            customerId: g.customerId,
            phone: phones[groupKey(g)] ?? '',
            saveToCustomer: !g.phoneValid && Boolean(save[groupKey(g)]),
          })),
          message,
        },
      })
      setChats(res.chats)
      onDone()
      // Un solo cliente: se abre directamente (es la acción del usuario)
      if (res.chats.length === 1) {
        window.open(res.chats[0].url, '_blank', 'noopener')
        setOpened(new Set([groupKey(res.chats[0])]))
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const draftIds = setup?.groups.flatMap((g) => g.documents.filter((d) => d.status === 'draft').map((d) => d.id)) ?? []

  async function markSent() {
    setBusy(true)
    setError(null)
    try {
      await api('/estimates/mark-sent', { method: 'POST', body: { ids: draftIds } })
      setMarked(true)
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t('sending.whatsappTitle')} onClose={onClose} wide>
      {loadError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
      {!setup && !loadError && <p className="text-sm text-slate-500">{t('common.loading')}</p>}
      {setup && chats && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{t('sending.whatsappReady', { count: chats.length })}</p>
          {chats.map((c) => {
            const k = groupKey(c)
            return (
              <div key={k} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-slate-900">{c.customerName}</p>
                  <p className="text-xs text-slate-500">
                    {c.phone} · {c.labels.join(', ')}
                  </p>
                </div>
                <a
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpened((s) => new Set(s).add(k))}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-3 py-2 text-sm font-semibold text-white hover:brightness-95"
                >
                  <WhatsAppIcon className="size-4" />
                  {opened.has(k) ? t('sending.openAgain') : t('sending.openWhatsApp')}
                </a>
              </div>
            )
          })}
          <p className="text-xs text-slate-500">{t('sending.linksExpire')}</p>
          {type === 'estimate' && draftIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm">
              <span>{marked ? t('sending.markedSent') : t('sending.markSentHint', { count: draftIds.length })}</span>
              {!marked && (
                <button type="button" className="btn-secondary px-3 py-1.5" disabled={busy} onClick={markSent}>
                  {t('sending.markSent')}
                </button>
              )}
            </div>
          )}
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end">
            <button type="button" className="btn-primary" onClick={onClose}>
              {t('common.close')}
            </button>
          </div>
        </div>
      )}
      {setup && !chats && (
        <form onSubmit={submit} className="space-y-4">
          <Skipped setup={setup} />
          {setup.groups.map((g) => {
            const k = groupKey(g)
            return (
              <div key={k} className="space-y-2 rounded-lg border border-slate-200 p-3">
                <GroupHeader group={g} type={type} />
                <label className="block">
                  <span className="label">{t('sending.phone')} *</span>
                  <input
                    className="input"
                    type="tel"
                    inputMode="tel"
                    required
                    placeholder="+1 401 555 0101"
                    value={phones[k] ?? ''}
                    onChange={(e) => setPhones((v) => ({ ...v, [k]: e.target.value }))}
                  />
                  <span className="mt-1 block text-xs text-slate-500">{t('sending.phoneHint')}</span>
                </label>
                {!g.phoneValid && (
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" className="size-4" checked={Boolean(save[k])} onChange={(e) => setSave((v) => ({ ...v, [k]: e.target.checked }))} />
                    {t('sending.savePhone')}
                  </label>
                )}
              </div>
            )
          })}
          <label className="block">
            <span className="label">{t('sending.message')}</span>
            <textarea className="input min-h-32" maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          <Variables />
          <p className="text-xs text-slate-500">{t('sending.whatsappHint')}</p>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn-primary" disabled={busy || setup.groups.length === 0}>
              {busy ? t('common.loading') : t('sending.prepareWhatsApp')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

/* ───────────── Convertir a invoice ───────────── */

interface BatchResult {
  created: { estimateId: number; label: string; invoiceId: number; invoiceNumber: number; status: string }[]
  skipped: { estimateId: number; label: string; reason: 'not_approved' | 'invoiced'; status: string }[]
}

const plusDays = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function ConvertToInvoiceDialog({
  ids,
  onClose,
  onDone,
}: {
  ids: number[]
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [issue, setIssue] = useState(false)
  const [dueDate, setDueDate] = useState(plusDays(15))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<BatchResult | null>(null)

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation()
    setBusy(true)
    setError(null)
    try {
      setResult(await api<BatchResult>('/estimates/invoice-batch', { method: 'POST', body: { ids, issue, dueDate } }))
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t('sending.convertTitle', { count: ids.length })} onClose={onClose}>
      {result ? (
        <div className="space-y-3 text-sm">
          <p className="font-medium text-slate-900">
            {t('sending.convertSummary', { created: result.created.length, skipped: result.skipped.length })}
          </p>
          {result.created.length > 0 && (
            <ul className="space-y-1">
              {result.created.map((c) => (
                <li key={c.invoiceId} className="text-emerald-800">
                  ✓ #{c.label} →{' '}
                  <Link to={`/invoices/${c.invoiceId}`} className="font-medium text-brand underline" onClick={onClose}>
                    {t('sending.invoiceN', { number: c.invoiceNumber })}
                  </Link>{' '}
                  <span className="text-xs text-slate-500">({t(`status.invoice.${c.status}`)})</span>
                </li>
              ))}
            </ul>
          )}
          {result.skipped.length > 0 && (
            <ul className="space-y-1 rounded-lg bg-amber-50 p-3 text-amber-900">
              {result.skipped.map((s) => (
                <li key={s.estimateId}>
                  #{s.label}: {t(`sending.skip.${s.reason}`, { status: t(`status.estimate.${s.status}`) })}
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <button type="button" className="btn-primary" onClick={onClose}>
              {t('common.close')}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-slate-600">{t('sending.convertHelp')}</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={issue} onChange={(e) => setIssue(e.target.checked)} />
            {t('sending.issueDirectly')}
          </label>
          <label className="block">
            <span className="label">{t('invoices.fields.dueDate')}</span>
            <input type="date" className="input" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? t('common.loading') : t('sending.convert')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

/* ───────────── Hook para listas y detalle ───────────── */

type Dialog = { kind: 'email' | 'whatsapp' | 'convert'; ids: number[] } | null

/** Abre los diálogos de convertir / correo / WhatsApp y avisa al terminar para recargar */
export function useDocumentSending(type: SendableType, onDone: () => void) {
  const [dialog, setDialog] = useState<Dialog>(null)
  const close = useCallback(() => setDialog(null), [])
  const open = {
    email: (ids: number[]) => setDialog({ kind: 'email', ids }),
    whatsapp: (ids: number[]) => setDialog({ kind: 'whatsapp', ids }),
    convert: (ids: number[]) => setDialog({ kind: 'convert', ids }),
  }
  let dialogs: ReactNode = null
  if (dialog?.kind === 'email') dialogs = <EmailDialog type={type} ids={dialog.ids} onClose={close} onDone={onDone} />
  if (dialog?.kind === 'whatsapp') dialogs = <WhatsAppDialog type={type} ids={dialog.ids} onClose={close} onDone={onDone} />
  if (dialog?.kind === 'convert') dialogs = <ConvertToInvoiceDialog ids={dialog.ids} onClose={close} onDone={onDone} />
  return { open, dialogs }
}

/** Botones de la barra de selección (o del detalle) */
export function SendButtons({
  ids,
  open,
  compact = false,
  extra,
}: {
  type: SendableType
  ids: number[]
  open: ReturnType<typeof useDocumentSending>['open']
  compact?: boolean
  extra?: ReactNode
}) {
  const { t } = useTranslation()
  const cls = `btn-secondary ${compact ? 'px-3 py-1.5' : ''}`
  return (
    <>
      <button type="button" className={cls} onClick={() => open.email(ids)}>
        ✉ {t('sending.emailShort')}
      </button>
      <button type="button" className={`${cls} inline-flex items-center gap-1.5`} onClick={() => open.whatsapp(ids)}>
        <WhatsAppIcon className="size-4 text-[#25D366]" /> {t('sending.whatsappShort')}
      </button>
      {extra}
    </>
  )
}

/* ───────────── Historial ───────────── */

interface History {
  sends: {
    id: number
    channel: 'email' | 'whatsapp'
    status: 'sent' | 'failed' | 'prepared'
    recipients: string[]
    cc: string[] | null
    subject: string | null
    error: string | null
    documentIds: number[]
    user: string | null
    createdAt: string
  }[]
  links: { id: number; createdAt: string; expiresAt: string; revokedAt: string | null; active: boolean }[]
}

export function SendHistory({ type, documentId, refreshKey = 0 }: { type: SendableType; documentId: number; refreshKey?: number }) {
  const { t } = useTranslation()
  const [history, setHistory] = useState<History | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    api<History>(`/document-sends?type=${type}&documentId=${documentId}`)
      .then(setHistory)
      .catch((err) => setError(errorMessage(err)))
  }, [type, documentId])
  useEffect(load, [load, refreshKey])

  async function revoke(id: number) {
    if (!confirm(t('sending.revokeConfirm'))) return
    try {
      await api(`/document-links/${id}/revoke`, { method: 'POST' })
      load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  if (!history || (history.sends.length === 0 && history.links.length === 0)) return error ? <p className="text-sm text-red-700">{error}</p> : null
  const activeLinks = history.links.filter((l) => l.active)
  return (
    <section className="card space-y-3 p-4" aria-label={t('sending.history')}>
      <h2 className="font-semibold text-slate-900">{t('sending.history')}</h2>
      <ul className="divide-y divide-slate-100 text-sm">
        {history.sends.map((s) => (
          <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
            <div className="min-w-0">
              <p className="font-medium text-slate-800">
                {s.channel === 'email' ? '✉ ' : ''}
                {s.channel === 'whatsapp' && <WhatsAppIcon className="mr-1 inline size-4 align-[-3px] text-[#25D366]" />}
                {s.recipients.join(', ')}
                {s.cc?.length ? <span className="text-slate-500"> · CC {s.cc.join(', ')}</span> : null}
              </p>
              {s.subject && <p className="truncate text-xs text-slate-500">{s.subject}</p>}
              {s.error && <p className="text-xs text-red-700">{s.error}</p>}
              <p className="text-xs text-slate-400">
                {formatDate(s.createdAt)} {new Date(s.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                {s.user ? ` · ${s.user}` : ''}
                {s.documentIds.length > 1 ? ` · ${t('sending.withOthers', { count: s.documentIds.length - 1 })}` : ''}
              </p>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                s.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : s.status === 'failed' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {t(`sending.status.${s.status}`)}
            </span>
          </li>
        ))}
      </ul>
      {activeLinks.length > 0 && (
        <div className="space-y-1 border-t border-slate-100 pt-3 text-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">{t('sending.publicLinks')}</p>
          {activeLinks.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600">{t('sending.linkInfo', { created: formatDate(l.createdAt), expires: formatDate(l.expiresAt) })}</span>
              <button type="button" className="text-sm text-red-600 hover:underline" onClick={() => revoke(l.id)}>
                {t('sending.revoke')}
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </section>
  )
}
