import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Invoice, InvoiceStatus } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'

export const INVOICE_STATUSES: InvoiceStatus[] = ['draft', 'issued', 'paid', 'void']

export default function InvoicesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    api<Invoice[]>(`/invoices${status ? `?status=${status}` : ''}`)
      .then((data) => {
        setInvoices(data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [status])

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

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && invoices.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : invoices.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{t('invoices.empty')}</div>
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {invoices.map((i) => (
              <Link key={i.id} to={`/invoices/${i.id}`} className="card block p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">#{i.number}</span>
                  <StatusBadge kind="invoice" status={i.status} />
                </div>
                <p className="mt-1 text-sm text-slate-600">{i.job?.name}</p>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-slate-500">{formatDate(i.issueDate)}</span>
                  <span className="font-medium">{money(i.total)}</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">{t('invoices.fields.number')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.issueDate')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.dueDate')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.job')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.estimate')}</th>
                  <th className="px-4 py-2.5">{t('invoices.fields.status')}</th>
                  <th className="px-4 py-2.5 text-right">{t('invoices.fields.total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((i) => (
                  <tr key={i.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/invoices/${i.id}`)}>
                    <td className="px-4 py-2.5 font-medium">
                      <Link to={`/invoices/${i.id}`}>#{i.number}</Link>
                    </td>
                    <td className="px-4 py-2.5">{formatDate(i.issueDate)}</td>
                    <td className="px-4 py-2.5">{formatDate(i.dueDate)}</td>
                    <td className="px-4 py-2.5">{i.job?.name}</td>
                    <td className="px-4 py-2.5">{i.estimate ? `#${i.estimate.number}` : '—'}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge kind="invoice" status={i.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{money(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
