import { ContractSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Customer from '#models/customer'
import Job from '#models/job'
import Estimate from '#models/estimate'
import ContractPayment from '#models/contract_payment'
import DocumentPhoto from '#models/document_photo'
import type { ClauseKey } from '#services/contract_clauses'

export const CONTRACT_KINDS = ['pre_contract', 'contract'] as const
export type ContractKind = (typeof CONTRACT_KINDS)[number]
export const CONTRACT_STATUSES = ['draft', 'sent', 'signed', 'void'] as const
export type ContractStatus = (typeof CONTRACT_STATUSES)[number]

/**
 * Pre-contrato o contrato de obra. Los datos de cliente/contratista y las cláusulas
 * se copian al emitirlo para que cambios posteriores no alteren lo ya enviado.
 */
export default class Contract extends ContractSchema {
  declare kind: ContractKind
  declare status: ContractStatus
  declare locale: 'es' | 'en'
  declare clauses: Partial<Record<ClauseKey, string>> | null

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  @belongsTo(() => Job)
  declare job: BelongsTo<typeof Job>

  @belongsTo(() => Estimate)
  declare estimate: BelongsTo<typeof Estimate>

  @belongsTo(() => Contract, { foreignKey: 'fromContractId' })
  declare fromContract: BelongsTo<typeof Contract>

  @hasMany(() => ContractPayment, { onQuery: (q) => q.orderBy('position').orderBy('id') })
  declare payments: HasMany<typeof ContractPayment>

  @hasMany(() => DocumentPhoto, { onQuery: (q) => q.orderBy('stage').orderBy('position').orderBy('id') })
  declare photos: HasMany<typeof DocumentPhoto>
}
