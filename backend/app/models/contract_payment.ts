import { ContractPaymentSchema } from '#database/schema'

export const PAYMENT_KINDS = ['deposit', 'progress', 'final'] as const
export type PaymentKind = (typeof PAYMENT_KINDS)[number]

export default class ContractPayment extends ContractPaymentSchema {
  declare kind: PaymentKind
}
