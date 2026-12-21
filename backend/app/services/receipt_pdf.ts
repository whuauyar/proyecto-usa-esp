import pdfmake from 'pdfmake'
import type { DateTime } from 'luxon'
import type Company from '#models/company'
import type Receipt from '#models/receipt'
import { logoNode } from '#services/pdf_service'
import { photosPdfSection, signatureOf, signaturePdfBlock } from '#services/signed_documents'
import { receiptLabel } from '#services/receipt_service'
import { contractLabel } from '#services/contract_service'

/**
 * PDF del recibo: una sola hoja con quién paga, cuánto, por qué y cómo, y las dos
 * firmas. Las fotos Antes/Después van en hojas siguientes.
 * (Las fuentes Helvetica las registra pdf_service al importarse.)
 */
const L = {
  en: {
    title: 'PAYMENT RECEIPT',
    receivedFrom: 'Received from:',
    address: 'Address:',
    job: 'Job:',
    details: 'Description:',
    contract: 'Contract:',
    customerId: 'Customer ID:',
    edited: (d: string) => `Edited after both parties signed (last change: ${d}).`,
    amount: 'Amount:',
    concept: 'For:',
    method: 'Payment method:',
    reference: 'Reference:',
    date: 'Date:',
    clientSig: 'Client / Owner:',
    contractorSig: 'Contractor:',
    photos: 'Photos',
    before: 'Before',
    after: 'After',
    void: 'VOID',
    methods: {
      cash: 'Cash',
      check: 'Check',
      card: 'Card',
      transfer: 'Bank transfer',
      zelle: 'Zelle',
      other: 'Other',
    },
  },
  es: {
    title: 'RECIBO DE PAGO',
    receivedFrom: 'Recibimos de:',
    address: 'Dirección:',
    job: 'Obra:',
    details: 'Descripción:',
    contract: 'Contrato:',
    customerId: 'Customer ID:',
    edited: (d: string) => `Editado después de las dos firmas (último cambio: ${d}).`,
    amount: 'Monto:',
    concept: 'Concepto:',
    method: 'Forma de pago:',
    reference: 'Referencia:',
    date: 'Fecha:',
    clientSig: 'Cliente / Propietario:',
    contractorSig: 'Contratista:',
    photos: 'Fotos',
    before: 'Antes',
    after: 'Después',
    void: 'ANULADO',
    methods: {
      cash: 'Efectivo',
      check: 'Cheque',
      card: 'Tarjeta',
      transfer: 'Transferencia',
      zelle: 'Zelle',
      other: 'Otro',
    },
  },
} as const

const money = (v: number) =>
  `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export async function renderReceiptPdf(company: Company, receipt: Receipt): Promise<Buffer> {
  const loc = receipt.locale === 'es' ? 'es' : 'en'
  const t = L[loc]
  const brand = company.primaryColor || '#1F5C99'
  const logo = await logoNode(company)
  const label = receiptLabel(receipt)
  const fmt = (d: DateTime | null | undefined) =>
    d ? d.toFormat(loc === 'es' ? 'dd/MM/yyyy' : 'MM/dd/yyyy') : null

  const row = (k: string, v: string | null | undefined) =>
    v ? [{ text: k, bold: true, color: '#555555' }, { text: v }] : null
  const rows = [
    row(t.date, fmt(receipt.receiptDate)),
    row(t.receivedFrom, receipt.clientName),
    row(t.customerId, receipt.$preloaded.customer ? receipt.customer?.externalCode : null),
    row(t.address, receipt.clientAddress),
    row(t.job, receipt.$preloaded.job ? receipt.job?.name : null),
    row(t.concept, receipt.description),
    row(t.details, receipt.details),
    row(t.method, receipt.paymentMethod ? t.methods[receipt.paymentMethod] : null),
    row(t.reference, receipt.paymentReference),
    row(
      t.contract,
      receipt.$preloaded.contract && receipt.contract ? contractLabel(receipt.contract) : null
    ),
  ].filter(Boolean)

  const companyLines = [
    { text: company.legalName || company.name, bold: true, fontSize: 13, color: brand },
    company.address ? { text: company.address, fontSize: 8 } : null,
    { text: [company.phone, company.email].filter(Boolean).join(' · '), fontSize: 8 },
  ].filter(Boolean)

  const photos = await photosPdfSection(
    receipt.photos ?? [],
    {
      title: `${t.photos} · ${label}`,
      before: t.before,
      after: t.after,
    },
    { newPage: false, perRow: 3 }
  )

  const definition: any = {
    pageSize: 'LETTER',
    pageMargins: [50, 40, 50, 50],
    defaultStyle: { font: 'Helvetica', fontSize: 10, color: '#222222', lineHeight: 1.25 },
    info: { title: `${t.title} ${label}`, author: company.name },
    watermark:
      receipt.status === 'void'
        ? { text: t.void, color: '#cc0000', opacity: 0.15, bold: true }
        : undefined,
    content: [
      {
        columns: [
          ...(logo ? [{ ...logo, width: 95 }] : []),
          { stack: companyLines, width: '*' },
          { text: label, width: 'auto', bold: true, color: '#555555' },
        ],
        columnGap: 12,
      },
      {
        canvas: [{ type: 'line', x1: 0, y1: 6, x2: 512, y2: 6, lineWidth: 1.5, lineColor: brand }],
        margin: [0, 2, 0, 10],
      },
      {
        text: t.title,
        alignment: 'center',
        fontSize: 20,
        characterSpacing: 1,
        margin: [0, 4, 0, 12],
      },
      {
        table: {
          widths: ['*'],
          body: [
            [
              {
                text: [
                  { text: `${t.amount} `, bold: true },
                  { text: money(Number(receipt.amount)), fontSize: 16, bold: true },
                ],
                alignment: 'center',
                margin: [0, 6, 0, 6],
              },
            ],
          ],
        },
        layout: { hLineColor: () => brand, vLineColor: () => brand },
        margin: [0, 0, 0, 12],
      },
      rows.length ? { table: { widths: [110, '*'], body: rows }, layout: 'noBorders' } : null,
      receipt.notes ? { text: receipt.notes, italics: true, margin: [0, 10, 0, 0] } : null,
      receipt.editedAfterSigningAt
        ? {
            text: t.edited(fmt(receipt.editedAfterSigningAt) ?? ''),
            fontSize: 8,
            color: '#b45309',
            margin: [0, 8, 0, 0],
          }
        : null,
      signaturePdfBlock(t.clientSig, t.date, signatureOf(receipt, 'client'), (d) => fmt(d)),
      signaturePdfBlock(t.contractorSig, t.date, signatureOf(receipt, 'contractor'), (d) => fmt(d)),
      ...photos,
    ].filter(Boolean),
  }
  return Buffer.from(await pdfmake.createPdf(definition).getBuffer())
}
