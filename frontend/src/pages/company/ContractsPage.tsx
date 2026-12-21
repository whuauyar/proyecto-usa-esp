import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, downloadFile, errorMessage } from '../../lib/api'
import type { Contract, ContractKind } from '../../lib/types'
import { formatDate, money } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'
import ActionsMenu from '../../components/estimates/ActionsMenu'
import { useContractActions } from '../../components/contracts/useContractActions'
import { CONTRACT_STATUSES } from '../../components/contracts/contractRules'
import { SendButtons, useDocumentSending } from '../../components/documents/DocumentSending'

const MAX_BATCH = 50
const KINDS: ContractKind[] = ['pre_contract', 'contract']

/** Número visible; los borradores llevan la etiqueta "Nº temporal" */
export function ContractNumber({ contract }: { contract: Contract }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`font-mono ${contract.status === 'void' ? 'line-through' : ''}`}>{contract.label}</span>
      {contract.number === null && (
        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800" title={t('contracts.tempHint')}>
          {t('estimates.tempTag')}
        </span>
      )}
    </span>
  )
}

/** Menú Contratos: pestañas Pre-contratos / Contratos con las mismas acciones que Presupuestos */
export default function ContractsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const kind: ContractKind = params.get('kind') === 'pre_contract' ? 'pre_contract' : 'contract'
  const [contracts, setContracts] = useState<Contract[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [exporting, setExporting] = useState(false)
  const [reload, setReload] = useState(0)
  // Tras enviar: los borradores enviados por correo pasan a Enviado con número definitivo
  const sending = useDocumentSending('contract', () => setReload((n) => n + 1))

  const { itemsFor, dialogs, error: actionError } = useContractActions({
    onSend: (channel, c) => sending.open[channel]([c.id]),
    onChanged: (c) => setContracts((list) => list.map((x) => (x.id === c.id ? { ...x, ...c } : x))),
    onDeleted: (c) => setContracts((list) => list.filter((x) => x.id !== c.id)),
  })

  useEffect(() => {
    setLoading(true)
    setSelected(new Set())
    api<Contract[]>(`/contracts?kind=${kind}${status ? `&status=${status}` : ''}`)
      .then((data) => {
        setContracts(data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [kind, status, reload])

  const allSelected = contracts.length > 0 && contracts.every((c) => selected.has(c.id))
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(contracts.map((c) => c.id)))

  async function exportSelected() {
    if (selected.size > MAX_BATCH) return setError(t('estimates.maxSelection'))
    setExporting(true)
    setError(null)
    try {
      await downloadFile('/contracts/export', { method: 'POST', body: { ids: [...selected] } }, 'Contratos.zip')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  const shownError = error ?? actionError
  const total = contracts.filter((c) => c.status !== 'void').reduce((s, c) => s + (c.totalPrice ?? 0), 0)

  return (
    <div>
      <PageHeader
        title={t('contracts.title')}
        subtitle={t('contracts.subtitle')}
        actions={
          <Link to={`/contracts/new?kind=${kind}`} className="btn-primary">
            + {t(`contracts.new.${kind}`)}
          </Link>
        }
      />

      <div role="tablist" className="mb-4 flex w-fit gap-1 rounded-lg bg-slate-100 p-1">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => {
              setStatus('')
              setParams({ kind: k })
            }}
            className={`rounded-md px-4 py-1.5 text-sm font-medium ${kind === k ? 'bg-white text-brand shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {t(`contracts.tabs.${k}`)}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {['', ...CONTRACT_STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1 text-sm ${status === s ? 'bg-brand text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {s ? t(`status.contract.${s}`) : t('estimates.allStatuses')}
          </button>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-white p-2.5 shadow-md">
          <span className="px-2 text-sm font-medium text-slate-700">{t('estimates.selected', { count: selected.size })}</span>
          <button type="button" className="btn-secondary px-3 py-1.5" disabled={exporting} onClick={exportSelected}>
            ⬇ {exporting ? t('common.loading') : t('estimates.zipPdf')}
          </button>
          <SendButtons type="contract" ids={[...selected]} open={sending.open} compact />
          <button type="button" className="ml-auto px-2 text-sm text-slate-500 hover:text-slate-900" onClick={() => setSelected(new Set())}>
            {t('estimates.clearSelection')}
          </button>
        </div>
      )}

      {shownError && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{shownError}</p>}

      {loading && contracts.length === 0 ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : contracts.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">
          <p>{t(`contracts.empty.${kind}`)}</p>
          <p className="mt-1 text-sm">{t('contracts.emptyHint')}</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            <label className="flex items-center gap-2 px-1 text-sm text-slate-600">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} className="size-4" />
              {t('estimates.selectAll')}
            </label>
            {contracts.map((c) => (
              <div key={c.id} className={`card flex gap-3 p-4 ${selected.has(c.id) ? 'ring-2 ring-brand/50' : ''}`}>
                <input type="checkbox" className="mt-1 size-4 shrink-0" aria-label={c.label} checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                <Link to={`/contracts/${c.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      <ContractNumber contract={c} />
                    </span>
                    <StatusBadge kind="contract" status={c.status} />
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-600">{c.clientName ?? c.customer?.name ?? '—'}</p>
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="text-slate-500">{formatDate(c.contractDate)}</span>
                    <span className="font-medium">{c.totalPrice === null ? '—' : money(c.totalPrice)}</span>
                  </div>
                </Link>
                <div className="-mr-2 -mt-1">
                  <ActionsMenu items={itemsFor(c)} />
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
                  <th className="px-4 py-2.5">{t('contracts.fields.number')}</th>
                  <th className="px-4 py-2.5">{t('contracts.fields.contractDate')}</th>
                  <th className="px-4 py-2.5">{t('contracts.fields.client')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.job')}</th>
                  <th className="px-4 py-2.5">{t('contracts.fields.origin')}</th>
                  <th className="px-4 py-2.5">{t('estimates.fields.status')}</th>
                  <th className="px-4 py-2.5 text-right">{t('contracts.fields.totalPrice')}</th>
                  <th className="w-12 px-2 py-2.5">
                    <span className="sr-only">{t('estimates.menu')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((c) => (
                  <tr
                    key={c.id}
                    className={`cursor-pointer hover:bg-slate-50 ${selected.has(c.id) ? 'bg-brand/5' : ''} ${c.status === 'void' ? 'text-slate-400' : ''}`}
                    onClick={() => navigate(`/contracts/${c.id}`)}
                  >
                    <td className="px-4 py-2.5" onClick={(ev) => ev.stopPropagation()}>
                      <input type="checkbox" aria-label={c.label} checked={selected.has(c.id)} onChange={() => toggle(c.id)} className="size-4" />
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      <ContractNumber contract={c} />
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(c.contractDate)}</td>
                    <td className="px-4 py-2.5">{c.clientName ?? c.customer?.name ?? '—'}</td>
                    <td className="px-4 py-2.5">{c.job?.name ?? '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {c.fromContract ? `↳ ${c.fromContract.label}` : c.estimate ? `${t('contracts.fromEstimateShort')} #${c.estimate.number ?? '—'}` : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge kind="contract" status={c.status} />
                      {c.signedAt && <span className="ml-1.5 text-xs text-slate-500">{formatDate(c.signedAt)}</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{c.totalPrice === null ? '—' : money(c.totalPrice)}</td>
                    <td className="px-2 py-1.5 text-right" onClick={(ev) => ev.stopPropagation()}>
                      <ActionsMenu items={itemsFor(c)} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td className="px-4 py-2.5" colSpan={7}>
                    {t('lines.total')} ({contracts.filter((c) => c.status !== 'void').length})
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
