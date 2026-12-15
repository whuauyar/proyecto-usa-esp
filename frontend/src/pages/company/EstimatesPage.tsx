import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, downloadFile, errorMessage } from '../../lib/api'
import type { Estimate, EstimateStatus } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'
import ActionsMenu from '../../components/estimates/ActionsMenu'
import { useEstimateActions } from '../../components/estimates/useEstimateActions'
import { SendButtons, useDocumentSending } from '../../components/documents/DocumentSending'

export const ESTIMATE_STATUSES: EstimateStatus[] = ['draft', 'sent', 'approved', 'rejected', 'invoiced', 'void']
const MAX_BATCH = 50

/** Número visible; las copias con numeración temporal llevan la etiqueta "Nº temporal" */
export function EstimateNumber({ estimate }: { estimate: Estimate }) {
  const { t } = useTranslation()
  if (estimate.number !== null) return <span className={estimate.status === 'void' ? 'line-through' : ''}>#{estimate.number}</span>
  return (
    <span className="inline-flex items-center gap-1.5" title={t('estimates.tempHint')}>
      <span className="font-mono text-slate-600">{estimate.label}</span>
      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
        {t('estimates.tempTag')}
      </span>
    </span>
  )
}

export default function EstimatesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [estimates, setEstimates] = useState<Estimate[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | null>(null)
  const [reload, setReload] = useState(0)
  const sending = useDocumentSending('estimate', () => setReload((n) => n + 1))

  const { itemsFor, dialogs, error: actionError, notice } = useEstimateActions({
    send: sending.open,
    onChanged: (e) => setEstimates((list) => list.map((x) => (x.id === e.id ? { ...x, ...e } : x))),
    onDeleted: (e) => {
      setEstimates((list) => list.filter((x) => x.id !== e.id))
      setSelected((s) => {
        const n = new Set(s)
        n.delete(e.id)
        return n
      })
    },
  })

  useEffect(() => {
    setLoading(true)
    api<Estimate[]>(`/estimates${status ? `?status=${status}` : ''}`)
      .then((data) => {
        setEstimates(data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [status, reload])
  // La selección se limpia al cambiar de filtro, no al recargar tras enviar
  useEffect(() => setSelected(new Set()), [status])

  const total = estimates.filter((e) => e.status !== 'void').reduce((s, e) => s + e.total, 0)
  const allSelected = estimates.length > 0 && estimates.every((e) => selected.has(e.id))
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(estimates.map((e) => e.id)))

  async function exportSelected(format: 'pdf' | 'xlsx') {
    if (selected.size > MAX_BATCH) {
      setError(t('estimates.maxSelection'))
      return
    }
    setExporting(format)
    setError(null)
    try {
      await downloadFile('/estimates/export', { method: 'POST', body: { ids: [...selected], format } }, `Presupuestos.zip`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setExporting(null)
    }
  }

  const shownError = error ?? actionError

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

      {selected.size > 0 && (
        <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-white p-2.5 shadow-md">
          <span className="px-2 text-sm font-medium text-slate-700">{t('estimates.selected', { count: selected.size })}</span>
          <button type="button" className="btn-secondary px-3 py-1.5" disabled={exporting !== null} onClick={() => exportSelected('pdf')}>
            ⬇ {exporting === 'pdf' ? t('common.loading') : t('estimates.zipPdf')}
          </button>
          <button type="button" className="btn-secondary px-3 py-1.5" disabled={exporting !== null} onClick={() => exportSelected('xlsx')}>
            ⬇ {exporting === 'xlsx' ? t('common.loading') : t('estimates.zipXlsx')}
          </button>
          <SendButtons type="estimate" ids={[...selected]} open={sending.open} compact />
          <button type="button" className="ml-auto px-2 text-sm text-slate-500 hover:text-slate-900" onClick={() => setSelected(new Set())}>
            {t('estimates.clearSelection')}
          </button>
        </div>
      )}

      {shownError && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{shownError}</p>}
      {notice && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {loading && estimates.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : estimates.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">{t('estimates.empty')}</div>
      ) : (
        <>
          {/* Móvil: tarjetas */}
          <div className="space-y-2 md:hidden">
            <label className="flex items-center gap-2 px-1 text-sm text-slate-600">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} className="size-4" />
              {t('estimates.selectAll')}
            </label>
            {estimates.map((e) => (
              <div key={e.id} className={`card flex gap-3 p-4 ${selected.has(e.id) ? 'ring-2 ring-brand/50' : ''}`}>
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0"
                  aria-label={e.label}
                  checked={selected.has(e.id)}
                  onChange={() => toggle(e.id)}
                />
                <Link to={`/estimates/${e.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      <EstimateNumber estimate={e} />
                    </span>
                    <StatusBadge kind="estimate" status={e.status} />
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-600">{e.job?.name}</p>
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="text-slate-500">{formatDate(e.issueDate)}</span>
                    <span className="font-medium">{money(e.total)}</span>
                  </div>
                </Link>
                <div className="-mr-2 -mt-1">
                  <ActionsMenu items={itemsFor(e)} />
                </div>
              </div>
            ))}
          </div>
          {/* Escritorio: tabla */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-2.5">
                    <input type="checkbox" aria-label={t('estimates.selectAll')} checked={allSelected} onChange={toggleAll} className="size-4" />
                  </th>
                  <th className="px-4 py-2.5">{t('estimates.fields.number')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.issueDate')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.job')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.customer')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.status')}</th>
                  <th className="px-4 py-2.5 text-right">{t('estimates.fields.total')}</th>
                  <th className="w-12 px-2 py-2.5">
                    <span className="sr-only">{t('estimates.menu')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {estimates.map((e) => (
                  <tr
                    key={e.id}
                    className={`cursor-pointer hover:bg-slate-50 ${selected.has(e.id) ? 'bg-brand/5' : ''} ${e.status === 'void' ? 'text-slate-400' : ''}`}
                    onClick={() => navigate(`/estimates/${e.id}`)}
                  >
                    <td className="px-4 py-2.5" onClick={(ev) => ev.stopPropagation()}>
                      <input type="checkbox" aria-label={e.label} checked={selected.has(e.id)} onChange={() => toggle(e.id)} className="size-4" />
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      <Link to={`/estimates/${e.id}`} onClick={(ev) => ev.stopPropagation()}>
                        <EstimateNumber estimate={e} />
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(e.issueDate)}</td>
                    <td className="px-4 py-2.5">{e.job?.name}</td>
                    <td className="px-4 py-2.5">{e.customer?.name}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge kind="estimate" status={e.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{money(e.total)}</td>
                    <td className="px-2 py-1.5 text-right" onClick={(ev) => ev.stopPropagation()}>
                      <ActionsMenu items={itemsFor(e)} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td className="px-4 py-2.5" colSpan={6}>
                    {t('lines.total')} ({estimates.filter((e) => e.status !== 'void').length})
                  </td>
                  <td className="px-4 py-2.5 text-right">{money(total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
      {dialogs}
      {sending.dialogs}
    </div>
  )
}
