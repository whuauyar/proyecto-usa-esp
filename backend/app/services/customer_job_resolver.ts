import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Customer from '#models/customer'
import Job from '#models/job'
import { nextCustomerCode } from '#services/customer_codes'

export interface CustomerJobInput {
  customerName: string
  address?: string | null
  jobName: string
}

/**
 * Invoice escrito a mano: busca el cliente y la obra por nombre (sin distinguir
 * mayúsculas) dentro de la empresa y los crea si no existen. El cliente nuevo
 * recibe su Customer ID autogenerado. La dirección se guarda en el cliente
 * (es la de "Bill To" del PDF) y, si la obra es nueva, también en la obra.
 */
export async function resolveCustomerJob(
  companyId: number,
  input: CustomerJobInput,
  trx: TransactionClientContract
) {
  const name = input.customerName.trim()
  const jobName = input.jobName.trim()
  const address = input.address?.trim() || null

  let customer = await Customer.query({ client: trx })
    .where('company_id', companyId)
    .whereRaw('lower(name) = ?', [name.toLowerCase()])
    .orderBy('id')
    .first()
  if (!customer) {
    customer = await Customer.create(
      { companyId, name, address, externalCode: await nextCustomerCode(companyId, trx) },
      { client: trx }
    )
  } else if (address && address !== customer.address) {
    customer.useTransaction(trx)
    customer.address = address
    await customer.save()
  }

  let job = await Job.query({ client: trx })
    .where('company_id', companyId)
    .where('customer_id', customer.id)
    .whereRaw('lower(name) = ?', [jobName.toLowerCase()])
    .orderBy('id')
    .first()
  if (!job) {
    job = await Job.create({ companyId, customerId: customer.id, name: jobName, address }, { client: trx })
  }
  return { customer, job }
}
