import vine from '@vinejs/vine'
import { CONTRACT_KINDS } from '#models/contract'
import { PAYMENT_KINDS } from '#models/contract_payment'

type Meta = { companyId: number }
const isoDate = () => vine.date({ formats: ['YYYY-MM-DD'] })
const text = (max: number) => vine.string().trim().maxLength(max).nullable().optional()
const ownedBy = (table: string) =>
  vine
    .number()
    .positive()
    .withoutDecimals()
    .exists({ table, column: 'id', filter: (db, _v, field) => {
        db.where('company_id', (field.meta as Meta).companyId)
      },
    })
    .nullable()
    .optional()

const payment = vine.object({
  kind: vine.enum(PAYMENT_KINDS),
  amount: vine.number().min(0).max(99_999_999).decimal([0, 2]).nullable().optional(),
  percent: vine.number().min(0).max(100).decimal([0, 2]).nullable().optional(),
  milestone: text(200),
  dueCondition: text(200),
})

const fields = {
  customerId: ownedBy('customers'),
  jobId: ownedBy('jobs'),
  contractDate: isoDate().optional(),
  locale: vine.enum(['es', 'en'] as const).optional(),
  clientName: text(200),
  clientPhone: text(30),
  clientAddress: text(300),
  /** Correo del cliente: se guarda en su ficha (si no hay cliente, se busca o crea por nombre) */
  customerEmail: vine.string().trim().email().maxLength(254).nullable().optional(),
  contractorName: text(200),
  contractorPhone: text(30),
  contractorAddress: text(300),
  contractorRegistration: text(50),
  scopeDescription: text(10000),
  totalPrice: vine.number().min(0).max(99_999_999).decimal([0, 2]).nullable().optional(),
  startDate: isoDate().nullable().optional(),
  endDate: isoDate().afterOrSameAs('startDate').nullable().optional(),
  terminationNoticeDays: vine.number().withoutDecimals().min(0).max(365).nullable().optional(),
  notes: text(5000),
  payments: vine.array(payment).maxLength(20).optional(),
}

export const createContractValidator = vine.withMetaData<Meta>().create({
  kind: vine.enum(CONTRACT_KINDS),
  ...fields,
})
export const updateContractValidator = vine.withMetaData<Meta>().create(fields)

export const contractStatusValidator = vine.create({
  status: vine.enum(['draft', 'sent', 'signed'] as const),
  signedAt: isoDate().optional(),
  number: vine.number().withoutDecimals().min(1).optional(),
})
export const voidContractValidator = vine.create({ reason: vine.string().trim().minLength(3).maxLength(500) })
export const copyContractValidator = vine.create({ contractDate: isoDate().optional() })
export const fromEstimateValidator = vine.create({
  kind: vine.enum(CONTRACT_KINDS),
  contractDate: isoDate().optional(),
})
export const convertContractValidator = vine.create({ contractDate: isoDate().optional() })
export const exportContractsValidator = vine.create({
  ids: vine.array(vine.number().withoutDecimals().min(1)).minLength(1).maxLength(50).distinct(),
})
