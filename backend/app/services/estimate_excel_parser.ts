import path from 'node:path'
import ExcelJS from 'exceljs'
import { DateTime } from 'luxon'
import { computeTotals, round2, type LineInput } from '#services/document_lines'

/**
 * Lector de los presupuestos de BBB en Excel (hoja "Billing Statement").
 *
 * Solo se leen VALORES: las fórmulas no se evalúan ni se ejecuta ninguna
 * macro; de las celdas con fórmula se usa el último resultado que guardó Excel.
 *
 * Formato esperado:
 *   A5/A6 obra · línea siguiente "Bidg #| - Interior Painting Work"
 *   B9 número · B10 fecha (MM/DD/YYYY) · B11 Customer ID
 *   F9..F11 Bill To (nombre, dirección, ciudad)
 *   Fila "Date | Description | # of Men | Hours | Amount | Cost Code | Balance"
 *   y debajo las líneas hasta la fila " Total ". Importe de la línea = Balance
 *   (en algunos archivos Amount vale 0 y el importe real está en Balance).
 */
export type ParsedEstimate = {
  sourceFile: string
  number: number
  issueDate: DateTime
  site: string | null
  workType: 'interior' | 'exterior' | 'other'
  workTypeLabel: string | null
  customerCode: string | null
  billTo: { name: string; address: string | null; cityStateZip: string | null }
  termsText: string | null
  reminderText: string | null
  lines: (LineInput & { amount: number; isSectionHeader: boolean })[]
  amountDue: number
  computedTotal: number
}

type Cell = ExcelJS.Cell | undefined

function value(cell: Cell): string | number | null {
  if (!cell) return null
  const v: any = cell.value
  if (v === null || v === undefined) return null
  if (typeof v === 'number' || typeof v === 'string') return v
  if (v instanceof Date) return DateTime.fromJSDate(v, { zone: 'utc' }).toFormat('MM/dd/yyyy')
  if (typeof v === 'object') {
    if ('result' in v) return v.result ?? null // fórmula: último valor calculado por Excel
    if ('formula' in v || 'sharedFormula' in v) return null // fórmula sin resultado guardado
    if ('richText' in v) return v.richText.map((t: any) => t.text).join('')
    if ('text' in v) return String(v.text) // hipervínculo
  }
  return String(v)
}

const text = (cell: Cell) => {
  const v = value(cell)
  if (v === null) return null
  const s = String(v).trim()
  return s === '' ? null : s
}

const number = (cell: Cell) => {
  const v = value(cell)
  if (v === null || v === '') return null
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[$,\s]/g, ''))
  return Number.isFinite(n) ? n : null
}

function parseUsDate(raw: string | null) {
  if (!raw) return null
  const d = DateTime.fromFormat(raw.trim(), 'M/d/yyyy')
  return d.isValid ? d : null
}

export async function parseEstimateWorkbook(file: string): Promise<ParsedEstimate> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(file)
  const ws = wb.getWorksheet('Billing Statement') ?? wb.worksheets[0]
  if (!ws) throw new Error(`${path.basename(file)}: no tiene hojas`)
  const at = (address: string) => ws.getCell(address)

  // Obra y tipo de trabajo (filas 4 a 8, columna A)
  let site: string | null = null
  let workTypeLabel: string | null = null
  for (let r = 4; r <= 8; r++) {
    const v = text(at(`A${r}`))
    if (!v) continue
    if (/painting work|work$/i.test(v)) workTypeLabel = v
    else if (!site) site = v
  }
  const workType = /exterior/i.test(workTypeLabel ?? '')
    ? 'exterior'
    : /interior/i.test(workTypeLabel ?? '')
      ? 'interior'
      : 'other'

  const numberValue = number(at('B9'))
  if (!numberValue) throw new Error(`${path.basename(file)}: falta el número (B9)`)
  const issueDate = parseUsDate(text(at('B10')))
  if (!issueDate) throw new Error(`${path.basename(file)}: fecha no válida en B10`)

  const code = value(at('B11'))
  const billName = text(at('F9'))
  if (!billName) throw new Error(`${path.basename(file)}: falta el Bill To (F9)`)

  // Cabecera de la tabla
  let headerRow = 0
  for (let r = 1; r <= ws.rowCount; r++) {
    if (text(at(`A${r}`)) === 'Date' && text(at(`B${r}`)) === 'Description') {
      headerRow = r
      break
    }
  }
  if (!headerRow) throw new Error(`${path.basename(file)}: no se encontró la tabla de líneas`)

  const lines: any[] = []
  let termsText: string | null = null
  let reminderText: string | null = null
  let amountDue: number | null = null
  let inTable = true

  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const a = text(at(`A${r}`))
    const f = text(at(`F${r}`))
    if (a?.startsWith('Terms:')) termsText = a
    if (a?.startsWith('Reminder:')) reminderText = a
    if (f && /^amount due:?$/i.test(f)) amountDue = number(at(`G${r}`))
    if (f && /^total$/i.test(f)) inTable = false
    if (!inTable) continue

    const description = text(at(`B${r}`))
    const date = parseUsDate(a)
    const men = number(at(`C${r}`))
    const hours = number(at(`D${r}`))
    const amount = number(at(`G${r}`)) ?? number(at(`E${r}`)) ?? 0
    const costCode = text(at(`F${r}`))

    if (!description && !date && !amount) continue // fila vacía o con solo un espacio

    const isSectionHeader = Boolean(description && !date && !amount && !men && !hours)
    let unitLabel: string | null = null
    let detail: string | null = description
    if (description && !isSectionHeader) {
      const [first, ...rest] = description.split(/\r?\n/)
      if (rest.length) {
        unitLabel = first.trim()
        detail = rest.join('\n').trim() || null
      } else if (/^(apt|bldg|bidg)\s*#/i.test(first)) {
        unitLabel = first.trim()
        detail = null
      }
    }

    lines.push({
      lineDate: date,
      unitLabel,
      description: detail,
      men,
      hours,
      amount: isSectionHeader ? 0 : round2(amount),
      costCode,
      isSectionHeader,
    })
  }

  const { total } = computeTotals(lines)

  return {
    sourceFile: path.basename(file),
    number: numberValue,
    issueDate,
    site,
    workType,
    workTypeLabel,
    customerCode: code === null ? null : String(code),
    billTo: { name: billName, address: text(at('F10')), cityStateZip: text(at('F11')) },
    termsText,
    reminderText,
    lines,
    amountDue: amountDue === null ? total : round2(amountDue),
    computedTotal: total,
  }
}
