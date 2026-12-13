import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Estimate, EstimateStatus } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'

export const ESTIMATE_STATUSES: EstimateStatus[] = ['draft', 'sent', 'approved', 'rejected', 'invoiced']

export default function EstimatesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [estimates, setEstimates] = useState<Estimate[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    api<Estimate[]>(`/estimates${status ? `?status=${status}` : ''}`)
      .then((data) => {
        setEstimates(data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [status])

  const total = estimates.reduce((s, e) => s + e.total, 0)

  return (
    <div>
      <PageHeader
        title={t('estimates.title')}
        subtitle={t('estimates.subtitle')}
        actions={
          <Link to="/estimates/new" className="btn-primary">
            + {t('estimates.new')}
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {['', ...ESTIMATE_STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1 text-sm ${
              status === s ? 'bg-brand text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {s ? t(`status.estimate.${s}`) : t('estimates.allStatuses')}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && estimates.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : estimates.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{t('estimates.empty')}</div>
      ) : (
        <>
          {/* Móvil: tarjetas */}
          <div className="space-y-2 md:hidden">
            {estimates.map((e) => (
              <Link key={e.id} to={`/estimates/${e.id}`} className="card block p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">#{e.number}</span>
                  <StatusBadge kind="estimate" status={e.status} />
                </div>
                <p className="mt-1 text-sm text-slate-600">{e.job?.name}</p>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-slate-500">{formatDate(e.issueDate)}</span>
                  <span className="font-medium">{money(e.total)}</span>
                </div>
              </Link>
            ))}
          </div>
          {/* Escritorio: tabla */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">{t('estimates.fields.number')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.issueDate')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.job')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.customer')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.status')}</th>
                  <th className="px-4 py-2.5 text-right">{t('estimates.fields.total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {estimates.map((e) => (
                  <tr key={e.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/estimates/${e.id}`)}>
                    <td className="px-4 py-2.5 font-medium">
                      <Link to={`/estimates/${e.id}`}>#{e.number}</Link>
                    </td>
                    <td className="px-4 py-2.5">{formatDate(e.issueDate)}</td>
                    <td className="px-4 py-2.5">{e.job?.name}</td>
                    <td className="px-4 py-2.5">{e.customer?.name}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge kind="estimate" status={e.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{money(e.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td className="px-4 py-2.5" colSpan={5}>
                    {t('lines.total')} ({estimates.length})
                  </td>
                  <td className="px-4 py-2.5 text-right">{money(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
