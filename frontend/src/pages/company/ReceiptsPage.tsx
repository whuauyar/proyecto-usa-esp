import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, downloadFile, errorMessage, openPdf } from '../../lib/api'
import type { Receipt, ReceiptStatus } from '../../lib/types'
import { formatDate, money, today } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'
import ActionsMenu from '../../components/estimates/ActionsMenu'
import type { MenuItem } from '../../components/estimates/ActionsMenu'
import { SendButtons, useDocumentSending } from '../../components/documents/DocumentSending'
import { VoidReceiptDialog } from './ReceiptEditorPage'

const STATUSES: ReceiptStatus[] = ['draft', 'signed', 'void']
const MAX_BATCH = 50

/**
 * Recibos de pago: filtro por estado, menú ⋮ por fila (editar, copiar, enviar, PDF, anular)
 * y selección múltiple (PDF en .zip, enviar por correo o WhatsApp), como en Invoices.
 */
export default function ReceiptsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [exporting, setExporting] = useState(false)
  const [voiding, setVoiding] = useState<Receipt | null>(null)
  const [reload, setReload] = useState(0)
  const sending = useDocumentSending('receipt', () => setReload((n) => n + 1))

  useEffect(() => {
    setLoading(true)
    setSelected(new Set())
    api<Receipt[]>(`/receipts${status ? `?status=${status}` : ''}`)
      .then((data) => {
        setReceipts(data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [status, reload])

  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const actions = {
    copy: (r: Receipt) =>
      run(async () => {
        const copy = await api<Receipt>(`/receipts/${r.id}/copy`, { method: 'POST', body: { receiptDate: today() } })
        navigate(`/receipts/${copy.id}`)
      }),
    printPdf: (r: Receipt) => run(() => openPdf(`/receipts/${r.id}/pdf`)),
    downloadPdf: (r: Receipt) => run(() => downloadFile(`/receipts/${r.id}/pdf?download=1`, {}, `${r.label}.pdf`)),
    remove: (r: Receipt) =>
      run(async () => {
        if (!confirm(t('receipts.confirmDelete', { label: r.label }))) return
        await api(`/receipts/${r.id}`, { method: 'DELETE' })
        setReceipts((list) => list.filter((x) => x.id !== r.id))
      }),
  }

  const itemsFor = (r: Receipt): MenuItem[] => [
    { key: 'open', label: r.status === 'void' ? t('estimates.actions.view') : t('estimates.actions.edit'), onClick: () => navigate(`/receipts/${r.id}`) },
    { key: 'copy', label: t('estimates.actions.copy'), onClick: () => actions.copy(r) },
    { key: 'email', label: t('sending.emailShort'), onClick: () => sending.open.email([r.id]), hidden: r.status === 'void', divider: true },
    { key: 'whatsapp', label: t('sending.whatsappShort'), onClick: () => sending.open.whatsapp([r.id]), hidden: r.status === 'void' },
    { key: 'print', label: t('estimates.actions.printPdf'), onClick: () => actions.printPdf(r), divider: true },
    { key: 'pdf', label: t('estimates.actions.downloadPdf'), onClick: () => actions.downloadPdf(r) },
    { key: 'delete', label: t('estimates.actions.delete'), onClick: () => actions.remove(r), danger: true, hidden: r.status !== 'draft', divider: true },
    { key: 'void', label: t('estimates.actions.void'), onClick: () => setVoiding(r), danger: true, hidden: r.status !== 'signed', divider: true },
  ]

  const allSelected = receipts.length > 0 && receipts.every((r) => selected.has(r.id))
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(receipts.map((r) => r.id)))

  async function exportSelected() {
    if (selected.size > MAX_BATCH) return setError(t('estimates.maxSelection'))
    setExporting(true)
    await run(() => downloadFile('/receipts/export', { method: 'POST', body: { ids: [...selected] } }, 'Recibos.zip'))
    setExporting(false)
  }

  const active = receipts.filter((r) => r.status !== 'void')
  const total = active.reduce((s, r) => s + r.amount, 0)
  const who = (r: Receipt) => r.clientName ?? r.customer?.name ?? '—'

  return (
    <div>
      <PageHeader
        title={t('receipts.title')}
        subtitle={t('receipts.subtitle')}
        actions={
          <Link to="/receipts/new" className="btn-primary">
            + {t('receipts.new')}
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {['', ...STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1 text-sm ${status === s ? 'bg-brand text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {s ? t(`status.receipt.${s}`) : t('estimates.allStatuses')}
          </button>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-white p-2.5 shadow-md">
          <span className="px-2 text-sm font-medium text-slate-700">{t('estimates.selected', { count: selected.size })}</span>
          <button type="button" className="btn-secondary px-3 py-1.5" disabled={exporting} onClick={exportSelected}>
            ⬇ {exporting ? t('common.loading') : t('estimates.zipPdf')}
          </button>
          <SendButtons type="receipt" ids={[...selected]} open={sending.open} compact />
          <button type="button" className="ml-auto px-2 text-sm text-slate-500 hover:text-slate-900" onClick={() => setSelected(new Set())}>
            {t('estimates.clearSelection')}
          </button>
        </div>
      )}

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && receipts.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : receipts.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">
          <p>{t('receipts.empty')}</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            <label className="flex items-center gap-2 px-1 text-sm text-slate-600">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} className="size-4" />
              {t('estimates.selectAll')}
            </label>
            {receipts.map((r) => (
              <div key={r.id} className={`card flex gap-3 p-4 ${selected.has(r.id) ? 'ring-2 ring-brand/50' : ''}`}>
                <input type="checkbox" className="mt-1 size-4 shrink-0" aria-label={r.label} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                <Link to={`/receipts/${r.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono font-semibold ${r.status === 'void' ? 'line-through' : ''}`}>{r.label}</span>
                    <StatusBadge kind="receipt" status={r.status} />
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-600">{who(r)}</p>
                  <div className="mt-1 flex items-center justify-between text-sm">
                    <span className="text-slate-500">{formatDate(r.receiptDate)}</span>
                    <span className="font-medium">{money(r.amount)}</span>
                  </div>
                </Link>
                <div className="shrink-0">
                  <ActionsMenu items={itemsFor(r)} />
                </div>
              </div>
            ))}
          </div>
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-2.5">
                    <input type="checkbox" aria-label={t('estimates.selectAll')} checked={allSelected} onChange={toggleAll} className="size-4" />
                  </th>
                  <th className="px-4 py-2.5">{t('receipts.fields.number')}</th>
                  <th className="px-4 py-2.5">{t('receipts.fields.date')}</th>
                  <th className="px-4 py-2.5">{t('receipts.fields.clientName')}</th>
                  <th className="px-4 py-2.5">{t('receipts.fields.description')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.status')}</th>
                  <th className="px-4 py-2.5 text-right">{t('receipts.fields.amount')}</th>
                  <th className="w-12 px-2 py-2.5">
                    <span className="sr-only">{t('estimates.menu')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receipts.map((r) => (
                  <tr
                    key={r.id}
                    className={`cursor-pointer hover:bg-slate-50 ${selected.has(r.id) ? 'bg-brand/5' : ''} ${r.status === 'void' ? 'text-slate-400' : ''}`}
                    onClick={() => navigate(`/receipts/${r.id}`)}
                  >
                    <td className="px-4 py-2.5" onClick={(ev) => ev.stopPropagation()}>
                      <input type="checkbox" aria-label={r.label} checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="size-4" />
                    </td>
                    <td className={`px-4 py-2.5 font-mono font-medium ${r.status === 'void' ? 'line-through' : ''}`}>{r.label}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(r.receiptDate)}</td>
                    <td className="px-4 py-2.5">{who(r)}</td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-slate-500">{r.description ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge kind="receipt" status={r.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{money(r.amount)}</td>
                    <td className="px-2 py-1.5 text-right" onClick={(ev) => ev.stopPropagation()}>
                      <ActionsMenu items={itemsFor(r)} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td className="px-4 py-2.5" colSpan={6}>
                    {t('lines.total')} ({active.length})
                  </td>
                  <td className="px-4 py-2.5 text-right">{money(total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      {voiding && (
        <VoidReceiptDialog
          receipt={voiding}
          onClose={() => setVoiding(null)}
          onDone={(r) => {
            setVoiding(null)
            setReceipts((list) => list.map((x) => (x.id === r.id ? { ...x, ...r } : x)))
          }}
        />
      )}
      {sending.dialogs}
    </div>
  )
}
