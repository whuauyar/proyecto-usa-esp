import type { Contract, ContractStatus } from '../../lib/types'

/** Mismas reglas que el backend (contracts_controller) */
export const CONTRACT_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  draft: ['sent', 'signed'],
  sent: ['draft', 'signed'],
  signed: [],
  void: [],
}
export const canEditContract = (c: Contract) => c.status === 'draft' || c.status === 'sent'
export const canDeleteContract = (c: Contract) => c.status === 'draft'
export const canVoidContract = (c: Contract) => c.status === 'sent' || c.status === 'signed'
export const canConvert = (c: Contract) => c.kind === 'pre_contract' && (c.status === 'sent' || c.status === 'signed')
export const CONTRACT_STATUSES: ContractStatus[] = ['draft', 'sent', 'signed', 'void']
