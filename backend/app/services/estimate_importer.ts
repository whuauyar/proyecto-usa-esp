import { readdir } from 'node:fs/promises'
import path from 'node:path'
import db from '@adonisjs/lucid/services/db'
import Company from '#models/company'
import Customer from '#models/customer'
import Job from '#models/job'
import Estimate from '#models/estimate'
import EstimateLine from '#models/estimate_line'
import { normalizeLines } from '#services/document_lines'
import { generateInvoiceFromEstimate } from '#services/invoice_service'
import { parseEstimateWorkbook, type ParsedEstimate } from '#services/estimate_excel_parser'

export type ImportOptions = {
  folder: string
  companySlug: string
  dryRun?: boolean
  /** Nombre de la obra; por defecto "<obra del Excel> – <Interior|Exterior>" */
  jobName?: string
  /** Genera además un invoice 'issued' por presupuesto (misma fecha y total) */
  createInvoices?: boolean
}

export type ImportRow = {
  file: string
  number: number
  date: string
  lines: number
  total: number
  action: 'create' | 'skip'
  reason?: string
}

export type ImportReport = {
  company: string
  customer: string
  job: string
  rows: ImportRow[]
  total: number
  created: number
  skipped: number
  invoicesCreated: number
  dryRun: boolean
}

const WORK_TYPE_NAME = { interior: 'Interior', exterior: 'Exterior', other: 'Other' } as const

/**
 * Importa una carpeta de Excel como UNA obra (job) con sus presupuestos.
 * Idempotente: un presupuesto con el mismo número y archivo de origen se omite.
 * Si algún total no cuadra con el "Amount Due" del Excel, no importa nada.
 */
export async function importEstimatesFolder(options: ImportOptions): Promise<ImportReport> {
  const company = await Company.findByOrFail('slug', options.companySlug)

  const files = (await readdir(options.folder))
    .filter((f) => f.toLowerCase().endsWith('.xlsx') && !f.startsWith('~$'))
    .sort()
  if (!files.length) throw new Error(`No hay archivos .xlsx en ${options.folder}`)

  const parsed: ParsedEstimate[] = []
  for (const file of files) parsed.push(await parseEstimateWorkbook(path.join(options.folder, file)))

  // 1) Verificación: total calculado = Amount Due del Excel
  const mismatches = parsed.filter((p) => Math.abs(p.computedTotal - p.amountDue) > 0.005)
  if (mismatches.length) {
    const detail = mismatches
      .map((m) => `${m.sourceFile} (#${m.number}): líneas ${m.computedTotal} ≠ Amount Due ${m.amountDue}`)
      .join('; ')
    throw new Error(`Los totales no cuadran, no se importó nada: ${detail}`)
  }

  // 2) Todos los archivos deben ser de la misma obra y el mismo cliente
  const first = parsed[0]
  const differentCustomer = parsed.find((p) => p.billTo.name !== first.billTo.name)
  if (differentCustomer) {
    throw new Error(
      `La carpeta mezcla clientes: ${first.billTo.name} y ${differentCustomer.billTo.name}`
    )
  }
  const jobName =
    options.jobName ?? `${first.site ?? first.billTo.name} – ${WORK_TYPE_NAME[first.workType]}`

  const existingCustomer = await Customer.query()
    .where('company_id', company.id)
    .where('name', first.billTo.name)
    .first()
  const existingJob = existingCustomer
    ? await Job.query()
        .where('company_id', company.id)
        .where('customer_id', existingCustomer.id)
        .where('name', jobName)
        .first()
    : null

  const rows: ImportRow[] = []
  for (const p of parsed) {
    let action: ImportRow['action'] = 'create'
    let reason: string | undefined
    if (existingJob) {
      const same = await Estimate.query()
        .where('company_id', company.id)
        .where('job_id', existingJob.id)
        .where('number', p.number)
        .first()
      if (same && same.sourceFile === p.sourceFile) {
        action = 'skip'
        reason = 'ya importado'
      } else if (same) {
        action = 'skip'
        reason = `el número ${p.number} ya existe en la obra (archivo ${same.sourceFile ?? 'manual'})`
      }
    }
    rows.push({
      file: p.sourceFile,
      number: p.number,
      date: p.issueDate.toISODate()!,
      lines: p.lines.length,
      total: p.amountDue,
      action,
      reason,
    })
  }

  const report: ImportReport = {
    company: company.name,
    customer: first.billTo.name,
    job: jobName,
    rows,
    total: Math.round(parsed.reduce((s, p) => s + p.amountDue, 0) * 100) / 100,
    created: rows.filter((r) => r.action === 'create').length,
    skipped: rows.filter((r) => r.action === 'skip').length,
    invoicesCreated: 0,
    dryRun: Boolean(options.dryRun),
  }
  if (options.dryRun || report.created === 0) return report

  // 3) Escritura
  const createdEstimates: Estimate[] = []
  await db.transaction(async (trx) => {
    const customer =
      existingCustomer ??
      (await Customer.create(
        {
          companyId: company.id,
          name: first.billTo.name,
          address: first.billTo.address,
          cityStateZip: first.billTo.cityStateZip,
          externalCode: first.customerCode,
        },
        { client: trx }
      ))
    const job =
      existingJob ??
      (await Job.create(
        {
          companyId: company.id,
          customerId: customer.id,
          name: jobName,
          address: first.site,
          workType: first.workType,
          status: 'active',
          description: first.workTypeLabel,
        },
        { client: trx }
      ))

    for (const p of parsed) {
      const row = rows.find((r) => r.file === p.sourceFile)!
      if (row.action !== 'create') continue
      const lines = normalizeLines(p.lines)
      const estimate = await Estimate.create(
        {
          companyId: company.id,
          customerId: customer.id,
          jobId: job.id,
          number: p.number,
          issueDate: p.issueDate,
          status: 'approved',
          subtotal: p.amountDue,
          total: p.amountDue,
          termsText: p.termsText,
          reminderText: p.reminderText,
          sourceFile: p.sourceFile,
        },
        { client: trx }
      )
      await EstimateLine.createMany(
        lines.map((l) => ({ ...l, estimateId: estimate.id })),
        { client: trx }
      )
      createdEstimates.push(estimate)
    }
  })

  if (options.createInvoices) {
    for (const estimate of createdEstimates) {
      await generateInvoiceFromEstimate(estimate, {
        status: 'issued',
        issueDate: estimate.issueDate,
        dueDate: estimate.issueDate,
      })
      report.invoicesCreated++
    }
  }

  return report
}
