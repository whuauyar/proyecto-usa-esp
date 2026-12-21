import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { errors as vineErrors } from '@vinejs/vine'
import { DateTime } from 'luxon'
import Contract from '#models/contract'
import type { ContractKind } from '#models/contract'
import ContractPayment from '#models/contract_payment'
import type { PaymentKind } from '#models/contract_payment'
import type Company from '#models/company'
import type Customer from '#models/customer'
import type Estimate from '#models/estimate'
import { resolveClauses } from '#services/contract_clauses'
import { photoJson, signaturesJson } from '#services/signed_documents'

const PREFIX: Record<ContractKind, string> = { pre_contract: 'PC', contract: 'C' }
const FILE_WORD: Record<ContractKind, string> = { pre_contract: 'PreContrato', contract: 'Contrato' }

/** PC-0001 / C-0001, o en borrador PC-BORR-0001 / C-BORR-0001 */
export function contractLabel(c: Pick<Contract, 'kind' | 'number' | 'tempNumber'>) {
  const p = PREFIX[c.kind]
  if (c.number !== null && c.number !== undefined) return `${p}-${String(c.number).padStart(4, '0')}`
  return `${p}-BORR-${String(c.tempNumber ?? 0).padStart(4, '0')}`
}

/** MM-DD-YYYY-PreContrato-PC-0001.pdf / MM-DD-YYYY-Contrato-C-0001.pdf */
export function contractFileName(c: Contract) {
  return `${c.contractDate.toFormat('MM-dd-yyyy')}-${FILE_WORD[c.kind]}-${contractLabel(c)}.pdf`
}

const maxOf = async (column: 'number' | 'temp_number', companyId: number, kind: ContractKind, trx?: TransactionClientContract) => {
  const row = await (trx ?? db).from('contracts').where('company_id', companyId).where('kind', kind).max(`${column} as max`).first()
  return Number(row?.max ?? 0)
}
export const nextContractNumber = async (companyId: number, kind: ContractKind, trx?: TransactionClientContract) =>
  (await maxOf('number', companyId, kind, trx)) + 1
export const nextContractTempNumber = async (companyId: number, kind: ContractKind, trx?: TransactionClientContract) =>
  (await maxOf('temp_number', companyId, kind, trx)) + 1

export const customerAddress = (c: Customer | null | undefined) =>
  c ? [c.address, c.cityStateZip].filter(Boolean).join(', ') || null : null

/** Datos del contratista tomados de la empresa */
export const contractorSnapshot = (company: Company) => ({
  contractorName: company.legalName || company.name,
  contractorPhone: company.phone,
  contractorAddress: company.address,
  contractorRegistration: company.registrationNumber,
})

export type PaymentInput = {
  kind: PaymentKind
  amount?: number | null
  percent?: number | null
  milestone?: string | null
  dueCondition?: string | null
}

const cents = (n: number) => Math.round(n * 100)

/**
 * Normaliza los pagos (importe calculado desde el % si falta) y comprueba que
 * sumen exactamente el precio total. Sin pagos no hay nada que validar.
 */
export function normalizePayments(payments: PaymentInput[], totalPrice: number | null) {
  const rows = payments.map((p, i) => {
    let amount = p.amount ?? null
    if (amount === null && p.percent !== null && p.percent !== undefined && totalPrice !== null) {
      amount = Math.round(totalPrice * p.percent) / 100
    }
    if (amount === null) {
      throw new vineErrors.E_VALIDATION_ERROR([
        { field: `payments.${i}.amount`, rule: 'required', message: 'Amount or percent required' },
      ])
    }
    return {
      kind: p.kind,
      amount,
      percent: p.percent ?? null,
      milestone: p.milestone ?? null,
      dueCondition: p.dueCondition ?? null,
      position: i,
    }
  })
  if (rows.length) {
    const sum = rows.reduce((s, r) => s + cents(r.amount), 0)
    if (totalPrice === null || sum !== cents(totalPrice)) {
      throw new vineErrors.E_VALIDATION_ERROR([
        {
          field: 'payments',
          rule: 'paymentsSum',
          message: 'Payments must add up to the total price',
          meta: { sum: (sum / 100).toFixed(2), total: totalPrice === null ? '—' : totalPrice.toFixed(2) },
        },
      ])
    }
  }
  return rows
}

export async function writePayments(contractId: number, rows: ReturnType<typeof normalizePayments>, trx: TransactionClientContract) {
  await ContractPayment.query({ client: trx }).where('contract_id', contractId).delete()
  if (rows.length) await ContractPayment.createMany(rows.map((r) => ({ ...r, contractId })), { client: trx })
}

/** Pagos sugeridos al generar desde un presupuesto: 30 % al firmar, 40 % de avance y el resto al final */
export function suggestedPayments(total: number, locale: 'es' | 'en'): PaymentInput[] {
  if (!total) return []
  const deposit = Math.round(total * 30) / 100
  const progress = Math.round(total * 40) / 100
  return [
    { kind: 'deposit', amount: deposit, percent: 30 },
    { kind: 'progress', amount: progress, percent: 40, milestone: locale === 'es' ? '50 % del trabajo' : '50% of the work' },
    { kind: 'final', amount: Math.round((total - deposit - progress) * 100) / 100, percent: 30 },
  ]
}

/** Alcance a partir de las líneas del presupuesto */
export function scopeFromEstimate(estimate: Estimate) {
  const lines = (estimate.lines ?? [])
    .map((l) => [l.unitLabel, l.description].map((x) => x?.trim()).filter(Boolean).join(' – '))
    .filter(Boolean)
  const head = estimate.job ? estimate.job.address || estimate.job.name : null
  return [head, ...lines.map((l) => `• ${l}`)].filter(Boolean).join('\n') || null
}

/**
 * Copia (snapshot) las cláusulas vigentes y los datos del contratista al emitir
 * (pasar de borrador a enviado o firmado). Lo emitido ya no cambia con la plantilla.
 */
export async function snapshotOnIssue(contract: Contract, company: Company) {
  contract.clauses = await resolveClauses(company, contract.kind, contract.locale)
  const c = contractorSnapshot(company)
  contract.contractorName = contract.contractorName || c.contractorName
  contract.contractorPhone = contract.contractorPhone || c.contractorPhone
  contract.contractorAddress = contract.contractorAddress || c.contractorAddress
  contract.contractorRegistration = contract.contractorRegistration || c.contractorRegistration
}

/** Cláusulas para mostrar o imprimir: las copiadas o, en borrador, las vigentes */
export async function clausesFor(contract: Contract, company: Company) {
  return contract.clauses
    ? { ...(await resolveClauses(company, contract.kind, contract.locale)), ...contract.clauses }
    : await resolveClauses(company, contract.kind, contract.locale)
}

const day = (d: DateTime | null | undefined) => (d ? d.toISODate() : null)

export function contractJson(c: Contract) {
  return {
    id: c.id,
    kind: c.kind,
    label: contractLabel(c),
    number: c.number,
    tempNumber: c.tempNumber,
    status: c.status,
    locale: c.locale,
    customerId: c.customerId,
    jobId: c.jobId,
    estimateId: c.estimateId,
    fromContractId: c.fromContractId,
    copiedFromId: c.copiedFromId,
    contractDate: day(c.contractDate),
    clientName: c.clientName,
    clientPhone: c.clientPhone,
    clientAddress: c.clientAddress,
    contractorName: c.contractorName,
    contractorPhone: c.contractorPhone,
    contractorAddress: c.contractorAddress,
    contractorRegistration: c.contractorRegistration,
    scopeDescription: c.scopeDescription,
    totalPrice: c.totalPrice === null ? null : Number(c.totalPrice),
    startDate: day(c.startDate),
    endDate: day(c.endDate),
    terminationNoticeDays: c.terminationNoticeDays,
    clausesLocked: c.clauses !== null,
    signedAt: day(c.signedAt),
    voidReason: c.voidReason,
    voidedAt: c.voidedAt,
    notes: c.notes,
    customer: c.$preloaded.customer ? (c.customer ? { id: c.customer.id, name: c.customer.name, email: c.customer.email } : null) : undefined,
    job: c.$preloaded.job ? (c.job ? { id: c.job.id, name: c.job.name, address: c.job.address } : null) : undefined,
    estimate: c.$preloaded.estimate
      ? c.estimate
        ? { id: c.estimate.id, number: c.estimate.number, tempNumber: c.estimate.tempNumber }
        : null
      : undefined,
    fromContract: c.$preloaded.fromContract
      ? c.fromContract
        ? { id: c.fromContract.id, label: contractLabel(c.fromContract) }
        : null
      : undefined,
    payments: c.$preloaded.payments
      ? c.payments.map((p) => ({
          id: p.id,
          kind: p.kind,
          amount: Number(p.amount),
          percent: p.percent === null ? null : Number(p.percent),
          milestone: p.milestone,
          dueCondition: p.dueCondition,
        }))
      : undefined,
    // Con las fotos cargadas (detalle) van también las imágenes de las firmas
    signatures: signaturesJson(c, c.$preloaded.photos !== undefined),
    photos: c.$preloaded.photos ? c.photos.map(photoJson) : undefined,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }
}

export const today = () => DateTime.now().startOf('day')
