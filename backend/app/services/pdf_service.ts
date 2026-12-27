import pdfmake from 'pdfmake'
import { estimateLabel } from '#services/estimate_numbering'
import type Company from '#models/company'
import type Estimate from '#models/estimate'
import type Invoice from '#models/invoice'
import type EstimateLine from '#models/estimate_line'
import type InvoiceLine from '#models/invoice_line'
import { companyHeader, PDF_LINE_HEIGHT, PDF_SIDE_MARGIN } from '#services/pdf_header'
import { documentDefaults } from '#services/document_defaults'

/**
 * PDF de presupuesto e invoice con pdfmake (JavaScript puro: funciona en
 * Railway sin Chrome). Replica el layout del "Billing Statement" de Excel.
 */

type Locale = 'es' | 'en'

const LABELS = {
  en: {
    estimateNo: 'Invoice #:',
    invoiceNo: 'Invoice #:',
    date: 'Date:',
    dueDate: 'Due date:',
    estimateRef: 'Ref. #:',
    customerId: 'Customer ID:',
    billTo: 'Bill To:',
    cols: ['Date', 'Description', '# of Men', 'Hours', 'Amount', 'Cost Code', 'Balance'],
    total: 'Total',
    amountDue: 'Amount Due:',
    interior: 'Interior Painting Work',
    exterior: 'Exterior Painting Work',
    other: 'Work',
  },
  es: {
    estimateNo: 'Invoice #:',
    invoiceNo: 'Invoice #:',
    date: 'Fecha:',
    dueDate: 'Vencimiento:',
    estimateRef: 'Ref. #:',
    customerId: 'ID cliente:',
    billTo: 'Facturar a:',
    cols: ['Fecha', 'Descripción', '# Hombres', 'Horas', 'Importe', 'Cód. costo', 'Saldo'],
    total: 'Total',
    amountDue: 'Importe a pagar:',
    interior: 'Trabajo de pintura interior',
    exterior: 'Trabajo de pintura exterior',
    other: 'Trabajo',
  },
} as const

const money = (value: number) =>
  `$${Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
const usDate = (d: { toFormat: (f: string) => string } | null | undefined) =>
  d ? d.toFormat('MM/dd/yyyy') : ''
const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))
const compact = <T>(items: (T | null | undefined | false | '')[]) => items.filter(Boolean) as T[]

type Doc = (Estimate | Invoice) & { lines: (EstimateLine | InvoiceLine)[] }

async function render(
  company: Company,
  doc: Doc,
  kind: 'estimate' | 'invoice',
  locale: Locale
): Promise<Buffer> {
  const L = LABELS[locale]
  const texts = await documentDefaults(company, kind, locale)
  const brand = company.primaryColor || '#1F5C99'

  const job = doc.job
  const workType = job ? L[job.workType as 'interior' | 'exterior' | 'other'] : ''
  const customer = doc.customer

  const idRows: any[] = []
  if (kind === 'estimate') {
    idRows.push([{ text: L.estimateNo, bold: true }, estimateLabel(doc as Estimate)])
    idRows.push([{ text: L.date, bold: true }, usDate(doc.issueDate)])
  } else {
    const inv = doc as Invoice
    idRows.push([{ text: L.invoiceNo, bold: true }, String(inv.number)])
    idRows.push([{ text: L.date, bold: true }, usDate(inv.issueDate)])
    idRows.push([{ text: L.dueDate, bold: true }, usDate(inv.dueDate)])
    if (inv.estimate) {
      idRows.push([{ text: L.estimateRef, bold: true }, `#${inv.estimate.number}`])
    }
  }
  idRows.push([{ text: L.customerId, bold: true }, customer?.externalCode ?? ''])

  const tableHeader = L.cols.map((c, i) => ({
    text: c,
    style: 'th',
    alignment: i >= 2 && i !== 5 ? 'right' : 'left',
  }))
  const body: any[] = [tableHeader]
  let hours = 0
  for (const line of doc.lines) {
    if (line.isSectionHeader) {
      const label = compact<string>([line.unitLabel, line.description]).join('\n')
      body.push(['', { text: label, bold: true, colSpan: 6 }, '', '', '', '', ''])
      continue
    }
    hours += Number(line.hours ?? 0)
    body.push([
      usDate(line.lineDate),
      {
        stack: compact<any>([
          line.unitLabel && { text: line.unitLabel, bold: true },
          line.description && { text: line.description },
        ]),
      },
      { text: num(line.men), alignment: 'right' },
      { text: num(line.hours), alignment: 'right' },
      { text: money(line.amount), alignment: 'right' },
      line.costCode ?? '',
      { text: money(line.amount), alignment: 'right' },
    ])
  }
  body.push([
    '',
    '',
    '',
    { text: hours ? String(hours) : '', alignment: 'right', bold: true },
    '',
    { text: L.total, bold: true },
    { text: money(doc.total), alignment: 'right', bold: true },
  ])

  const title = 'INVOICE'

  const header = await companyHeader(company, locale)
  const definition: any = {
    pageSize: 'LETTER',
    pageMargins: [PDF_SIDE_MARGIN, 40, PDF_SIDE_MARGIN, 60],
    defaultStyle: {
      font: 'Helvetica',
      fontSize: 9,
      color: '#222222',
      lineHeight: PDF_LINE_HEIGHT,
    },
    info: { title: `${title} ${kind === 'estimate' ? estimateLabel(doc as Estimate) : doc.number}`, author: company.name },
    footer: (current: number, count: number) => ({
      margin: [40, 10, 40, 0],
      columns: [
        { text: texts.footer ?? '', fontSize: 8, color: '#666666' },
        { text: `${current} / ${count}`, alignment: 'right', fontSize: 8, color: '#666666' },
      ],
    }),
    content: compact<any>([
      ...header,
      { text: title, style: 'title', color: brand },
      job && { text: job.address || job.name, bold: true, margin: [0, 6, 0, 2] },
      job && { text: `Bldg # - ${workType}`, margin: [0, 0, 0, 8] },
      texts.headerNote && { text: texts.headerNote, italics: true, margin: [0, 0, 0, 8] },
      {
        columns: [
          { width: '*', table: { body: idRows }, layout: 'noBorders' },
          {
            width: 220,
            stack: compact<any>([
              { text: L.billTo, bold: true },
              { text: customer?.name ?? '', bold: true, margin: [0, 2, 0, 2] },
              customer?.address && { text: customer.address },
              customer?.cityStateZip && { text: customer.cityStateZip },
            ]),
          },
        ],
        margin: [0, 0, 0, 12],
      },
      {
        table: { headerRows: 1, widths: [52, '*', 38, 34, 58, 44, 62], body },
        layout: {
          fillColor: (row: number) => (row === 0 ? brand : row % 2 === 0 ? '#F4F7FB' : null),
          hLineColor: () => '#D0D7E2',
          vLineColor: () => '#D0D7E2',
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      },
      {
        margin: [0, 12, 0, 0],
        columns: [
          {
            width: '*',
            stack: compact<any>([
              doc.reminderText && { text: doc.reminderText, margin: [0, 0, 0, 4] },
              doc.termsText && { text: doc.termsText, margin: [0, 0, 0, 4] },
              doc.notes && { text: doc.notes, italics: true },
            ]),
          },
          {
            width: 'auto',
            table: {
              body: [
                [
                  { text: L.amountDue, bold: true, fontSize: 11, noWrap: true },
                  { text: money(doc.total), bold: true, fontSize: 11, alignment: 'right' },
                ],
              ],
            },
            layout: 'noBorders',
          },
        ],
      },
      kind === 'invoice' &&
        texts.warranty && {
          text: texts.warranty,
          fontSize: 8,
          color: '#555555',
          margin: [0, 16, 0, 0],
        },
    ]),
    styles: {
      title: { fontSize: 16, bold: true, characterSpacing: 1 },
      th: { bold: true, color: '#FFFFFF' },
    },
  }

  return Buffer.from(await pdfmake.createPdf(definition).getBuffer())
}

export async function renderEstimatePdf(company: Company, estimate: Estimate, locale?: Locale) {
  return render(company, estimate as Doc, 'estimate', locale ?? (company.defaultLocale as Locale))
}

export async function renderInvoicePdf(company: Company, invoice: Invoice, locale?: Locale) {
  return render(company, invoice as Doc, 'invoice', locale ?? (company.defaultLocale as Locale))
}
