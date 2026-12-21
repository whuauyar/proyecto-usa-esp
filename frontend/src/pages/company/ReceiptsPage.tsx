import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage, openPdf } from '../../lib/api'
import type { Receipt, ReceiptStatus } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'

const STATUSES: ReceiptStatus[] = ['draft', 'signed', 'void']

/** Recibos de pago: lista con filtro por estado y total cobrado */
export default function ReceiptsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    api<Receipt[]>(`/receipts${status ? `?status=${status}` : ''}`)
      .then((data) => {
        setReceipts(data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [status])

  const active = receipts.filter((r) => r.status !== 'void')
  const total = active.reduce((s, r) => s + r.amount, 0)
  const print = (r: Receipt) => openPdf(`/receipts/${r.id}/pdf`).catch((err) => setError(errorMessage(err)))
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
            {receipts.map((r) => (
              <Link key={r.id} to={`/receipts/${r.id}`} className="card block p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-mono font-semibold ${r.status === 'void' ? 'line-through' : ''}`}>{r.label}</span>
                  <StatusBadge kind="receipt" status={r.status} />
                </div>
                <p className="mt-1 truncate text-sm text-slate-600">{who(r)}</p>
                <div className="mt-1 flex items-center justify-between text-sm">
                  <span className="text-slate-500">{formatDate(r.receiptDate)}</span>
                  <span className="flex items-center gap-3">
                    <button
                      type="button"
                      className="rounded px-2 py-1 text-slate-600 ring-1 ring-slate-200"
                      onClick={(e) => {
                        e.preventDefault()
                        void print(r)
                      }}
                    >
                      🖨 {t('receipts.print')}
                    </button>
                    <span className="font-medium">{money(r.amount)}</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">{t('receipts.fields.number')}</th>
                  <th className="px-4 py-2.5">{t('receipts.fields.date')}</th>
                  <th className="px-4 py-2.5">{t('receipts.fields.clientName')}</th>
                  <th className="px-4 py-2.5">{t('receipts.fields.description')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.status')}</th>
                  <th className="px-4 py-2.5 text-right">{t('receipts.fields.amount')}</th>
                  <th className="w-12 px-2 py-2.5">
                    <span className="sr-only">{t('receipts.print')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receipts.map((r) => (
                  <tr key={r.id} className={`cursor-pointer hover:bg-slate-50 ${r.status === 'void' ? 'text-slate-400' : ''}`} onClick={() => navigate(`/receipts/${r.id}`)}>
                    <td className={`px-4 py-2.5 font-mono font-medium ${r.status === 'void' ? 'line-through' : ''}`}>{r.label}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(r.receiptDate)}</td>
                    <td className="px-4 py-2.5">{who(r)}</td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-slate-500">{r.description ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge kind="receipt" status={r.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{money(r.amount)}</td>
                    <td className="px-2 py-1.5 text-right" onClick={(ev) => ev.stopPropagation()}>
                      <button type="button" className="rounded px-2 py-1 hover:bg-slate-100" title={t('receipts.print')} aria-label={t('receipts.print')} onClick={() => void print(r)}>
                        🖨
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td className="px-4 py-2.5" colSpan={5}>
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
    </div>
  )
}
