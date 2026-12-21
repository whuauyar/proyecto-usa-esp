import { ReceiptSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Customer from '#models/customer'
import Job from '#models/job'
import Contract from '#models/contract'
import DocumentPhoto from '#models/document_photo'
import ReceiptEdit from '#models/receipt_edit'

export const RECEIPT_STATUSES = ['draft', 'signed', 'void'] as const
export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number]
export const PAYMENT_METHODS = ['cash', 'check', 'card', 'transfer', 'zelle', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

/**
 * Recibo de pago simple: quién paga, cuánto, por qué y cómo, con fotos Antes/Después
 * y firmas en pantalla del cliente y del contratista. Con las dos firmas queda "firmado".
 */
export default class Receipt extends ReceiptSchema {
  declare status: ReceiptStatus
  declare locale: 'es' | 'en'
  declare paymentMethod: PaymentMethod | null

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  @belongsTo(() => Job)
  declare job: BelongsTo<typeof Job>

  @belongsTo(() => Contract)
  declare contract: BelongsTo<typeof Contract>

  @hasMany(() => DocumentPhoto, {
    onQuery: (q) => q.orderBy('stage').orderBy('position').orderBy('id'),
  })
  declare photos: HasMany<typeof DocumentPhoto>

  @hasMany(() => ReceiptEdit, {
    onQuery: (q) => q.orderBy('created_at', 'desc').orderBy('id', 'desc'),
  })
  declare edits: HasMany<typeof ReceiptEdit>
}
