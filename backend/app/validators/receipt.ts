import vine from '@vinejs/vine'
import { PAYMENT_METHODS } from '#models/receipt'

type Meta = { companyId: number }
const text = (max: number) => vine.string().trim().maxLength(max).nullable().optional()
const ownedBy = (table: string) =>
  vine
    .number()
    .positive()
    .withoutDecimals()
    .exists({
      table,
      column: 'id',
      filter: (db, _v, field) => {
        db.where('company_id', (field.meta as Meta).companyId)
      },
    })
    .nullable()
    .optional()

const fields = {
  customerId: ownedBy('customers'),
  jobId: ownedBy('jobs'),
  contractId: ownedBy('contracts'),
  receiptDate: vine.date({ formats: ['YYYY-MM-DD'] }).optional(),
  clientName: text(200),
  clientAddress: text(300),
  /** Obra escrita a mano: se busca por nombre en el cliente o se crea */
  jobName: text(200),
  /** Correo del cliente: se guarda en su ficha */
  customerEmail: vine.string().trim().email().maxLength(254).nullable().optional(),
  description: text(2000),
  details: text(5000),
  paymentMethod: vine.enum(PAYMENT_METHODS).nullable().optional(),
  paymentReference: text(100),
  notes: text(2000),
  locale: vine.enum(['es', 'en'] as const).optional(),
}

export const createReceiptValidator = vine.withMetaData<Meta>().create({
  ...fields,
  amount: vine.number().min(0.01).max(99_999_999).decimal([0, 2]),
})
export const updateReceiptValidator = vine.withMetaData<Meta>().create({
  ...fields,
  amount: vine.number().min(0.01).max(99_999_999).decimal([0, 2]).optional(),
})
export const voidReceiptValidator = vine.create({
  reason: vine.string().trim().minLength(3).maxLength(500),
})

export const exportReceiptsValidator = vine.create({
  ids: vine.array(vine.number().withoutDecimals().min(1)).minLength(1).maxLength(50).distinct(),
})

export const copyReceiptValidator = vine.create({
  receiptDate: vine.date({ formats: ['YYYY-MM-DD'] }).optional(),
})
