import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, downloadFile, errorMessage, openPdf } from '../../lib/api'
import type { Contract } from '../../lib/types'
import { today } from '../../lib/format'
import type { MenuItem } from '../estimates/ActionsMenu'
import { SignDialog, VoidContractDialog } from './ContractDialogs'
import { canConvert, canDeleteContract, canEditContract, canVoidContract } from './contractRules'

/** Acciones de un pre-contrato / contrato (lista y detalle) */
export function useContractActions({
  onChanged,
  onDeleted,
  onSend,
}: {
  onChanged: (c: Contract) => void
  onDeleted: (c: Contract) => void
  /** Si se da, el menú ofrece Enviar por correo / WhatsApp (diálogos de useDocumentSending) */
  onSend?: (channel: 'email' | 'whatsapp', c: Contract) => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [voiding, setVoiding] = useState<Contract | null>(null)
  const [signing, setSigning] = useState<Contract | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const actions = {
    copy: (c: Contract) =>
      run(async () => {
        const copy = await api<Contract>(`/contracts/${c.id}/copy`, { method: 'POST', body: { contractDate: today() } })
        navigate(`/contracts/${copy.id}`)
      }),
    convert: (c: Contract) =>
      run(async () => {
        if (!confirm(t('contracts.convertConfirm', { label: c.label }))) return
        const created = await api<Contract>(`/contracts/${c.id}/convert`, { method: 'POST', body: { contractDate: today() } })
        navigate(`/contracts/${created.id}`)
      }),
    printPdf: (c: Contract) => run(() => openPdf(`/contracts/${c.id}/pdf`)),
    downloadPdf: (c: Contract) => run(() => downloadFile(`/contracts/${c.id}/pdf?download=1`, {}, `${c.label}.pdf`)),
    remove: (c: Contract) =>
      run(async () => {
        if (!confirm(t('contracts.confirmDelete', { label: c.label }))) return
        await api(`/contracts/${c.id}`, { method: 'DELETE' })
        onDeleted(c)
      }),
    void: (c: Contract) => setVoiding(c),
    sign: (c: Contract) => setSigning(c),
  }

  const itemsFor = (c: Contract, { inDetail = false } = {}): MenuItem[] => [
    { key: 'open', label: canEditContract(c) ? t('estimates.actions.edit') : t('estimates.actions.view'), onClick: () => navigate(`/contracts/${c.id}`), hidden: inDetail },
    { key: 'sign', label: `✍ ${t('contracts.actions.sign')}`, onClick: () => actions.sign(c), hidden: !canEditContract(c) },
    { key: 'convert', label: t('contracts.actions.convert'), onClick: () => actions.convert(c), hidden: !canConvert(c) },
    { key: 'copy', label: t('estimates.actions.copy'), onClick: () => actions.copy(c) },
    { key: 'email', label: t('sending.emailShort'), onClick: () => onSend?.('email', c), hidden: !onSend || c.status === 'void', divider: true },
    { key: 'whatsapp', label: t('sending.whatsappShort'), onClick: () => onSend?.('whatsapp', c), hidden: !onSend || c.status === 'void' },
    { key: 'print', label: t('estimates.actions.printPdf'), onClick: () => actions.printPdf(c), divider: true },
    { key: 'pdf', label: t('estimates.actions.downloadPdf'), onClick: () => actions.downloadPdf(c) },
    { key: 'delete', label: t('estimates.actions.delete'), onClick: () => actions.remove(c), danger: true, hidden: !canDeleteContract(c), divider: true },
    { key: 'void', label: t('estimates.actions.void'), onClick: () => actions.void(c), danger: true, hidden: !canVoidContract(c), divider: true },
  ]

  const done = (updated: Contract) => {
    setVoiding(null)
    setSigning(null)
    onChanged(updated)
  }
  const dialogs = (
    <>
      {voiding && <VoidContractDialog contract={voiding} onClose={() => setVoiding(null)} onDone={done} />}
      {signing && <SignDialog contract={signing} onClose={() => setSigning(null)} onDone={done} />}
    </>
  )

  return { actions, itemsFor, dialogs, error, setError }
}
