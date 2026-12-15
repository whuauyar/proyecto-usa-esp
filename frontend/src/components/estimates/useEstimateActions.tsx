import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, downloadFile, errorMessage, openPdf } from '../../lib/api'
import type { Estimate } from '../../lib/types'
import { today } from '../../lib/format'
import type { MenuItem } from './ActionsMenu'
import { VoidDialog } from './EstimateDialogs'
import { canDelete, canEdit, canVoid } from './estimateRules'

/**
 * Acciones de un presupuesto (lista y detalle): editar/ver, copiar, PDF, Excel, eliminar o anular.
 */
export function useEstimateActions({
  onChanged,
  onDeleted,
  send,
}: {
  onChanged: (e: Estimate) => void
  onDeleted: (e: Estimate) => void
  /** Convertir a invoice / enviar por correo o WhatsApp (diálogos de useDocumentSending) */
  send?: { convert: (ids: number[]) => void; email: (ids: number[]) => void; whatsapp: (ids: number[]) => void }
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [voiding, setVoiding] = useState<Estimate | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    setNotice(null)
    try {
      await fn()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const actions = {
    copy: (e: Estimate) =>
      run(async () => {
        const copy = await api<Estimate>(`/estimates/${e.id}/copy`, { method: 'POST', body: { issueDate: today() } })
        setNotice(t('estimates.copied', { label: copy.label }))
        navigate(`/estimates/${copy.id}`)
      }),
    printPdf: (e: Estimate) => run(() => openPdf(`/estimates/${e.id}/pdf`)),
    downloadPdf: (e: Estimate) => run(() => downloadFile(`/estimates/${e.id}/pdf?download=1`, {}, `Presp-${e.label}.pdf`)),
    downloadXlsx: (e: Estimate) => run(() => downloadFile(`/estimates/${e.id}/xlsx`, {}, `Presp-${e.label}.xlsx`)),
    remove: (e: Estimate) =>
      run(async () => {
        if (!confirm(t('estimates.confirmDelete', { number: e.label }))) return
        await api(`/estimates/${e.id}`, { method: 'DELETE' })
        onDeleted(e)
      }),
    void: (e: Estimate) => setVoiding(e),
  }

  const itemsFor = (e: Estimate, { inDetail = false } = {}): MenuItem[] => [
    {
      key: 'open',
      label: canEdit(e) ? t('estimates.actions.edit') : t('estimates.actions.view'),
      onClick: () => navigate(`/estimates/${e.id}`),
      hidden: inDetail,
    },
    { key: 'copy', label: t('estimates.actions.copy'), onClick: () => actions.copy(e) },
    { key: 'convert', label: t('sending.convertShort'), onClick: () => send?.convert([e.id]), hidden: !send || e.status !== 'approved' || inDetail, divider: true },
    { key: 'email', label: t('sending.emailShort'), onClick: () => send?.email([e.id]), hidden: !send || e.status === 'void', divider: !send || e.status !== 'approved' || inDetail },
    { key: 'whatsapp', label: t('sending.whatsappShort'), onClick: () => send?.whatsapp([e.id]), hidden: !send || e.status === 'void' },
    { key: 'print', label: t('estimates.actions.printPdf'), onClick: () => actions.printPdf(e), divider: true },
    { key: 'pdf', label: t('estimates.actions.downloadPdf'), onClick: () => actions.downloadPdf(e) },
    { key: 'xlsx', label: t('estimates.actions.downloadXlsx'), onClick: () => actions.downloadXlsx(e) },
    { key: 'delete', label: t('estimates.actions.delete'), onClick: () => actions.remove(e), danger: true, hidden: !canDelete(e), divider: true },
    { key: 'void', label: t('estimates.actions.void'), onClick: () => actions.void(e), danger: true, hidden: !canVoid(e), divider: true },
  ]

  const dialogs = voiding && (
    <VoidDialog
      estimate={voiding}
      onClose={() => setVoiding(null)}
      onDone={(updated) => {
        setVoiding(null)
        onChanged(updated)
      }}
    />
  )

  return { actions, itemsFor, dialogs, error, notice, setError }
}
