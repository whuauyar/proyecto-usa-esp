import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Invoice, InvoiceStatus } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'
import ActionsMenu from '../../components/estimates/ActionsMenu'
import { SendButtons, useDocumentSending } from '../../components/documents/DocumentSending'

export const INVOICE_STATUSES: InvoiceStatus[] = ['draft', 'issued', 'paid', 'void']

export default function InvoicesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [reload, setReload] = useState(0)
  const sending = useDocumentSending('invoice', () => setReload((n) => n + 1))

  useEffect(() => {
    setLoading(true)
    api<Invoice[]>(`/invoices${status ? `?status=${status}` : ''}`)
      .then((data) => {
        setInvoices(data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [status, reload])
  useEffect(() => setSelected(new Set()), [status])

  const allSelected = invoices.length > 0 && invoices.every((i) => selected.has(i.id))
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(invoices.map((i) => i.id)))
  const menu = (i: Invoice) => [
    { key: 'open', label: t('estimates.actions.view'), onClick: () => navigate(`/invoices/${i.id}`) },
    { key: 'email', label: t('sending.emailShort'), onClick: () => sending.open.email([i.id]), hidden: i.status === 'void', divider: true },
    { key: 'whatsapp', label: t('sending.whatsappShort'), onClick: () => sending.open.whatsapp([i.id]), hidden: i.status === 'void' },
  ]

  return (
    <div>
      <PageHeader title={t('invoices.title')} subtitle={t('invoices.subtitle')} />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {['', ...INVOICE_STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1 text-sm ${
              status === s ? 'bg-brand text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {s ? t(`status.invoice.${s}`) : t('estimates.allStatuses')}
          </button>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-white p-2.5 shadow-md">
          <span className="px-2 text-sm font-medium text-slate-700">{t('estimates.selected', { count: selected.size })}</span>
          <SendButtons type="invoice" ids={[...selected]} open={sending.open} compact />
          <button type="button" className="ml-auto px-2 text-sm text-slate-500 hover:text-slate-900" onClick={() => setSelected(new Set())}>
            {t('estimates.clearSelection')}
          </button>
        </div>
      )}

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && invoices.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : invoices.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{t('invoices.empty')}</div>
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            <label className="flex items-center gap-2 px-1 text-sm text-slate-600">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} className="size-4" />
              {t('estimates.selectAll')}
            </label>
            {invoices.map((i) => (
              <div key={i.id} className={`card flex gap-3 p-4 ${selected.has(i.id) ? 'ring-2 ring-brand/50' : ''}`}>
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0"
                  aria-label={`#${i.number}`}
                  checked={selected.has(i.id)}
                  onChange={() => toggle(i.id)}
                />
                <Link to={`/invoices/${i.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">#{i.number}</span>
                    <StatusBadge kind="invoice" status={i.status} />
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-600">{i.job?.name}</p>
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="text-slate-500">{formatDate(i.issueDate)}</span>
                    <span className="font-medium">{money(i.total)}</span>
                  </div>
                </Link>
                <div className="-mr-2 -mt-1">
                  <ActionsMenu items={menu(i)} />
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
                  <th className="px-4 py-2.5">{t('invoices.fields.number')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.issueDate')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.dueDate')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.job')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.estimate')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.status')}</th>
                  <th className="px-4 py-2.5 text-right">{t('invoices.fields.total')}</th>
                  <th className="w-12 px-2 py-2.5">
                    <span className="sr-only">{t('estimates.menu')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((i) => (
                  <tr
                    key={i.id}
                    className={`cursor-pointer hover:bg-slate-50 ${selected.has(i.id) ? 'bg-brand/5' : ''}`}
                    onClick={() => navigate(`/invoices/${i.id}`)}
                  >
                    <td className="px-4 py-2.5" onClick={(ev) => ev.stopPropagation()}>
                      <input type="checkbox" aria-label={`#${i.number}`} checked={selected.has(i.id)} onChange={() => toggle(i.id)} className="size-4" />
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      <Link to={`/invoices/${i.id}`} onClick={(ev) => ev.stopPropagation()}>
                        #{i.number}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{formatDate(i.issueDate)}</td>
                    <td className="px-4 py-2.5">{formatDate(i.dueDate)}</td>
                    <td className="px-4 py-2.5">{i.job?.name}</td>
                    <td className="px-4 py-2.5">{i.estimate ? `#${i.estimate.number}` : '—'}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge kind="invoice" status={i.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{money(i.total)}</td>
                    <td className="px-2 py-1.5 text-right" onClick={(ev) => ev.stopPropagation()}>
                      <ActionsMenu items={menu(i)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {sending.dialogs}
    </div>
  )
}
