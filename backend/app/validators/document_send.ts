import vine from '@vinejs/vine'
import type { FieldContext } from '@vinejs/vine/types'
import { SENDABLE_TYPES } from '#models/document_send'
import { MAX_DOCUMENTS } from '#services/document_delivery'
import { splitEmails } from '#validators/rules/notification'

export const MAX_RECIPIENTS = 10
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/

/** Lista de correos separados por coma (hasta 10). Normaliza a "a@x.com, b@y.com" */
const emailListRule = vine.createRule(
  (value: unknown, _options: undefined, field: FieldContext) => {
    if (typeof value !== 'string') return
    const list = splitEmails(value)
    if (list.length > MAX_RECIPIENTS) {
      field.report('', 'emailListMax', field, { max: MAX_RECIPIENTS })
      return
    }
    const bad = list.find((e) => !EMAIL.test(e) || e.length > 254)
    if (bad) {
      field.report('', 'notificationEmails', field, { email: bad })
      return
    }
    field.mutate(list.join(', '), field)
  }
)
const emailList = () => vine.string().trim().maxLength(2600).use(emailListRule())

const ids = () =>
  vine
    .array(vine.number().withoutDecimals().min(1))
    .minLength(1)
    .maxLength(MAX_DOCUMENTS)
    .distinct()
const customerId = () => vine.number().withoutDecimals().min(1).nullable()

export const sendSetupValidator = vine.create({
  type: vine.enum(SENDABLE_TYPES),
  ids: ids(),
})

export const sendEmailValidator = vine.create({
  type: vine.enum(SENDABLE_TYPES),
  ids: ids(),
  recipients: vine
    .array(
      vine.object({
        customerId: customerId(),
        to: emailList(),
        saveToCustomer: vine.boolean().optional(),
      })
    )
    .minLength(1)
    .maxLength(MAX_DOCUMENTS),
  cc: emailList().optional(),
  subject: vine.string().trim().maxLength(300).optional(),
  body: vine.string().trim().maxLength(10000).optional(),
})

export const sendWhatsAppValidator = vine.create({
  type: vine.enum(SENDABLE_TYPES),
  ids: ids(),
  phones: vine
    .array(
      vine.object({
        customerId: customerId(),
        phone: vine
          .string()
          .trim()
          .maxLength(30)
          .regex(/^[+\d\s().-]*$/),
        saveToCustomer: vine.boolean().optional(),
      })
    )
    .maxLength(MAX_DOCUMENTS)
    .optional(),
  message: vine.string().trim().maxLength(3000).optional(),
})

export const sendHistoryValidator = vine.create({
  type: vine.enum(SENDABLE_TYPES),
  documentId: vine.number().withoutDecimals().min(1),
})

export const estimateIdsValidator = vine.create({ ids: ids() })

export const invoiceBatchValidator = vine.create({
  ids: ids(),
  issue: vine.boolean().optional(),
  dueDate: vine.date({ formats: ['YYYY-MM-DD'] }).optional(),
})
