import pdfmake from 'pdfmake'
import type { DateTime } from 'luxon'
import type Company from '#models/company'
import type Contract from '#models/contract'
import { logoNode } from '#services/pdf_service'
import { clausesFor, contractLabel } from '#services/contract_service'
import { photosPdfSection, signatureOf, signaturePdfBlock } from '#services/signed_documents'

/**
 * PDF del pre-contrato / contrato con el layout del modelo "Construction Contract":
 * título centrado, datos de las partes, secciones numeradas y líneas de firma.
 * Un dato vacío se imprime como línea en blanco para llenarlo a mano.
 * (Las fuentes Helvetica las registra pdf_service al importarse.)
 */
const L = {
  en: {
    title: { contract: 'CONSTRUCTION CONTRACT', pre_contract: 'PRE-CONTRACT' },
    madeOn: { contract: 'This Construction Contract is made on', pre_contract: 'This Pre-Contract is made on' },
    between: 'between:',
    client: 'Client/Owner:',
    contractor: 'Contractor:',
    fullName: 'Full Name:',
    phone: 'Phone Number:',
    address: 'Full Address:',
    registration: 'RI Contractor Reg. #:',
    s1: '1. Scope of Work:',
    project: 'Project Description:',
    s2: '2. Contract Price and Payment:',
    total: 'Total Price:',
    deposit: 'Deposit:',
    progress: 'Progress Payments:',
    final: 'Final Payment:',
    dueSigning: 'due upon signing',
    uponReaching: 'upon reaching',
    milestone: '(milestone)',
    uponCompletion: 'upon completion and approval',
    s3: '3. Timeline:',
    startOn: 'Work will start on',
    finishBy: 'and is expected to finish by',
    s4: '4. Responsibilities:',
    rClient: 'Client:',
    rContractor: 'Contractor:',
    s5: '5. Termination:',
    s6: '6. Signatures:',
    legal: 'Notices:',
    clientSig: 'Client Signature:',
    contractorSig: 'Contractor Signature:',
    date: 'Date:',
    photos: 'Photos',
    before: 'Before',
    after: 'After',
    page: (x: number, y: number) => `Page ${x} of ${y}`,
  },
  es: {
    title: { contract: 'CONTRATO DE OBRA', pre_contract: 'PRE-CONTRATO' },
    madeOn: { contract: 'Este Contrato de Obra se celebra el', pre_contract: 'Este Pre-Contrato se celebra el' },
    between: 'entre:',
    client: 'Cliente/Propietario:',
    contractor: 'Contratista:',
    fullName: 'Nombre completo:',
    phone: 'Teléfono:',
    address: 'Dirección completa:',
    registration: 'N.º registro de contratista (RI):',
    s1: '1. Alcance del trabajo:',
    project: 'Descripción del proyecto:',
    s2: '2. Precio del contrato y pagos:',
    total: 'Precio total:',
    deposit: 'Depósito:',
    progress: 'Pagos de avance:',
    final: 'Pago final:',
    dueSigning: 'al firmar',
    uponReaching: 'al alcanzar',
    milestone: '(hito)',
    uponCompletion: 'al terminar y aprobar el trabajo',
    s3: '3. Plazos:',
    startOn: 'El trabajo comenzará el',
    finishBy: 'y se espera que termine el',
    s4: '4. Responsabilidades:',
    rClient: 'Cliente:',
    rContractor: 'Contratista:',
    s5: '5. Terminación:',
    s6: '6. Firmas:',
    legal: 'Avisos:',
    clientSig: 'Firma del cliente:',
    contractorSig: 'Firma del contratista:',
    date: 'Fecha:',
    photos: 'Fotos',
    before: 'Antes',
    after: 'Después',
    page: (x: number, y: number) => `Página ${x} de ${y}`,
  },
} as const

const money = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
/** Valor subrayado o línea en blanco para llenar a mano */
const fill = (value: string | null | undefined, blankWidth = 40) =>
  value && value.trim()
    ? { text: ` ${value} `, decoration: 'underline' as const }
    : { text: ' '.repeat(blankWidth), decoration: 'underline' as const }
const dateText = (d: DateTime | null | undefined, locale: 'es' | 'en') =>
  d ? d.toFormat(locale === 'es' ? 'dd/MM/yyyy' : 'MM/dd/yyyy') : null

export async function renderContractPdf(company: Company, contract: Contract): Promise<Buffer> {
  const loc = contract.locale === 'es' ? 'es' : 'en'
  const t = L[loc]
  const kind = contract.kind
  const clauses = await clausesFor(contract, company)
  const brand = company.primaryColor || '#1F5C99'
  const logo = await logoNode(company)
  const label = contractLabel(contract)
  const total = contract.totalPrice === null ? null : Number(contract.totalPrice)
  const payments = contract.payments ?? []

  const party = (title: string, name: string | null, phone: string | null, address: string | null, reg?: string | null) => [
    { text: title, bold: true, margin: [0, 10, 0, 4] },
    {
      margin: [12, 0, 0, 0],
      stack: [
        { columns: [{ width: '*', text: [t.fullName, ' ', fill(name, 60)] }, { width: 190, text: [t.phone, ' ', fill(phone, 28)] }], columnGap: 10 },
        { text: [t.address, ' ', fill(address, 90)], margin: [0, 6, 0, 0] },
        reg ? { text: [t.registration, ' ', fill(reg)], margin: [0, 6, 0, 0] } : null,
      ].filter(Boolean),
    },
  ]
  const section = (title: string, body: any[]) => ({
    stack: [{ text: title, bold: true, margin: [0, 14, 0, 4] }, ...body],
    unbreakable: body.length < 6,
  })
  const amount = (v: number | null | undefined) => (v === null || v === undefined ? null : money(v))

  // Pagos: los del contrato o, si no hay, las tres líneas en blanco del modelo
  const paymentLines: any[] = payments.length
    ? payments.map((p) => {
        const a = fill(money(Number(p.amount)), 20)
        const pct = p.percent !== null ? ` (${Number(p.percent)}%)` : ''
        if (p.kind === 'deposit') return { text: [t.deposit, ' ', a, pct, ' ', p.dueCondition || t.dueSigning] }
        if (p.kind === 'final') return { text: [t.final, ' ', a, pct, ' ', p.dueCondition || t.uponCompletion] }
        return {
          text: [t.progress, ' ', a, pct, ' ', p.dueCondition || t.uponReaching, ' ', fill(p.milestone, 25), ' ', t.milestone],
        }
      })
    : [
        { text: [t.deposit, ' ', fill(null, 25), ' ', t.dueSigning] },
        { text: [t.progress, ' ', fill(null, 25), ' ', t.uponReaching, ' ', fill(null, 25), ' ', t.milestone] },
        { text: [t.final, ' ', fill(null, 25), ' ', t.uponCompletion] },
      ]

  const days = contract.terminationNoticeDays
  const termination = (clauses.termination || '').split('{days}')
  const terminationText =
    termination.length > 1
      ? [termination[0], fill(days === null ? null : String(days), 10), termination.slice(1).join(String(days ?? ''))]
      : [clauses.termination]

  // Firma dibujada en pantalla si la hay; si no, la línea para firmar a mano
  const signature = (who: string, role: 'client' | 'contractor') =>
    signaturePdfBlock(who, t.date, signatureOf(contract, role), (d) => dateText(d, loc))
  const photos = await photosPdfSection(contract.$preloaded.photos ? contract.photos : [], {
    title: `${t.photos} · ${label}`,
    before: t.before,
    after: t.after,
  })

  const companyLines = [
    { text: company.legalName || company.name, bold: true, fontSize: 13, color: brand },
    company.registrationNumber ? { text: `${t.registration} ${company.registrationNumber}`, fontSize: 8 } : null,
    company.licenseInfo ? { text: company.licenseInfo, fontSize: 8, italics: true } : null,
    company.address ? { text: company.address, fontSize: 8 } : null,
    { text: [company.phone, company.email].filter(Boolean).join(' · '), fontSize: 8 },
  ].filter(Boolean)

  const definition: any = {
    pageSize: 'LETTER',
    pageMargins: [50, 40, 50, 50],
    defaultStyle: { font: 'Helvetica', fontSize: 10, color: '#222222', lineHeight: 1.25 },
    info: { title: `${t.title[kind]} ${label}`, author: company.name },
    footer: (current: number, count: number) => ({
      margin: [50, 15, 50, 0],
      columns: [
        { text: [label, clauses.footer ? ` · ${clauses.footer}` : ''].join(''), fontSize: 8, color: '#666666' },
        { text: t.page(current, count), alignment: 'right', fontSize: 8, color: '#666666' },
      ],
    }),
    content: [
      {
        columns: [...(logo ? [{ ...logo, width: 95 }] : []), { stack: companyLines, width: '*' }, { text: label, width: 'auto', bold: true, color: '#555555' }],
        columnGap: 12,
      },
      { canvas: [{ type: 'line', x1: 0, y1: 6, x2: 512, y2: 6, lineWidth: 1.5, lineColor: brand }], margin: [0, 2, 0, 10] },
      { text: t.title[kind], alignment: 'center', fontSize: 22, characterSpacing: 1, margin: [0, 4, 0, 14] },
      { text: [t.madeOn[kind], ' ', fill(dateText(contract.contractDate, loc), 45), ' ', t.between] },
      ...party(t.client, contract.clientName, contract.clientPhone, contract.clientAddress),
      ...party(t.contractor, contract.contractorName, contract.contractorPhone, contract.contractorAddress, contract.contractorRegistration),
      section(t.s1, [
        { text: clauses.scope_intro },
        contract.scopeDescription
          ? { stack: [{ text: t.project }, { text: contract.scopeDescription, margin: [12, 2, 0, 0] }] }
          : { text: [t.project, ' ', fill(null, 80)] },
      ]),
      section(t.s2, [
        { text: [t.total, ' ', fill(amount(total), 30)] },
        { text: clauses.payment_terms },
        { stack: paymentLines, margin: [0, 2, 0, 0] },
      ]),
      section(t.s3, [
        {
          text: [
            t.startOn, ' ', fill(dateText(contract.startDate, loc), 20), ' ', t.finishBy, ' ',
            fill(dateText(contract.endDate, loc), 20), ', ', clauses.timeline_note,
          ],
        },
      ]),
      section(t.s4, [
        { text: [{ text: `${t.rClient} `, bold: true }, clauses.responsibilities_client] },
        { text: [{ text: `${t.rContractor} `, bold: true }, clauses.responsibilities_contractor] },
      ]),
      section(t.s5, [{ text: terminationText }]),
      clauses.legal_notices ? section(t.legal, [{ text: clauses.legal_notices, fontSize: 9 }]) : null,
      contract.notes ? { text: contract.notes, italics: true, margin: [0, 10, 0, 0] } : null,
      {
        stack: [
          { text: t.s6, bold: true, margin: [0, 14, 0, 4] },
          clauses.signature_note ? { text: clauses.signature_note, fontSize: 9, color: '#444444' } : null,
          signature(t.clientSig, 'client'),
          signature(t.contractorSig, 'contractor'),
        ].filter(Boolean),
        unbreakable: true,
      },
      ...photos,
    ].filter(Boolean),
  }
  return Buffer.from(await pdfmake.createPdf(definition).getBuffer())
}
