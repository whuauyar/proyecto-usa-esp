import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import app from '@adonisjs/core/services/app'
import drive from '@adonisjs/drive/services/main'
import type Company from '#models/company'
import type Estimate from '#models/estimate'
import { round2 } from '#services/document_lines'
import { estimateLabel } from '#services/estimate_numbering'

/**
 * Exporta un presupuesto a .xlsx rellenando la plantilla "Billing Statement" de la empresa.
 *
 * Se edita el XML del archivo directamente (no con exceljs) porque exceljs pierde columnas
 * de la tabla y estilos al reescribir el libro. Así se conservan estilos, anchos, celdas
 * combinadas, impresión y la tabla Table1. Los totales se escriben como fórmulas con su
 * valor calculado guardado, y el libro se marca para recalcular al abrirse.
 *
 * Contrato de la plantilla (el mismo que los Excel de BBB):
 *   A1-A3 empresa · "Phone:"/"E-mail:" con el valor en la celda de al lado · A5 obra · A6 tipo de trabajo
 *   "Statement #:", "Date:", "Customer ID:" con el valor a la derecha · "Bill To:" con 3 filas a la derecha
 *   Una tabla (Table1) con columnas Date, Description, # of Men, Hours, Amount, Cost Code, Balance
 *   y fila de totales · celdas que empiezan por "Reminder:" y "Terms:" · "Amount Due:" con el valor a la derecha
 */

const BUILTIN_TEMPLATES: Record<string, string> = {
  'bbb-quality-painting': 'estimate-bbb.xlsx',
}
const REQUIRED_COLUMNS = ['Date', 'Description', '# of Men', 'Hours', 'Amount', 'Cost Code', 'Balance'] as const
const MAX_PART = 10 * 1024 * 1024

export class TemplateError extends Error {}

type Attrs = Record<string, string>
type Cell = { attrs: Attrs; inner: string }
type Row = { attrs: Attrs; cells: Map<number, Cell> }

// ---------- utilidades XML ----------
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
const esc = (s: string) =>
  clean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const unesc = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')

function parseAttrs(s: string): Attrs {
  const o: Attrs = {}
  for (const m of s.matchAll(/([\w:]+)="([^"]*)"/g)) o[m[1]] = m[2]
  return o
}
const attrsXml = (a: Attrs) => Object.entries(a).map(([k, v]) => ` ${k}="${v}"`).join('')

function colIndex(letters: string) {
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n
}
function colName(n: number) {
  let s = ''
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}
function splitRef(ref: string) {
  const m = ref.match(/^([A-Z]+)(\d+)$/)
  if (!m) throw new TemplateError(`Referencia no válida: ${ref}`)
  return { col: colIndex(m[1]), row: Number(m[2]) }
}
const plainText = (inner: string) => unesc([...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''))
const runProps = (inner: string) => [...inner.matchAll(/<r>(<rPr>[\s\S]*?<\/rPr>)?\s*<t\b/g)].map((m) => m[1] ?? '')
const richText = (parts: [string, string][]) =>
  `<is>${parts
    .filter(([, t]) => t !== '')
    .map(([p, t]) => `<r>${p}<t xml:space="preserve">${esc(t)}</t></r>`)
    .join('')}</is>`

async function readPart(zip: JSZip, name: string) {
  const file = zip.file(name)
  if (!file) return null
  const size = (file as any)._data?.uncompressedSize
  if (typeof size === 'number' && size > MAX_PART) throw new TemplateError('La plantilla es demasiado grande')
  return file.async('string')
}

function resolveTarget(base: string, target: string) {
  if (target.startsWith('/')) return target.slice(1)
  const parts = base.split('/').slice(0, -1)
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop()
    else if (seg !== '.') parts.push(seg)
  }
  return parts.join('/')
}
const relsPath = (part: string) => {
  const i = part.lastIndexOf('/')
  return `${part.slice(0, i)}/_rels/${part.slice(i + 1)}.rels`
}

// ---------- hoja ----------
class Sheet {
  rows = new Map<number, Row>()

  constructor(sheetData: string, shared: string[]) {
    for (const m of sheetData.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const attrs = parseAttrs(m[1])
      const r = Number(attrs.r)
      delete attrs.r
      delete attrs.spans
      const cells = new Map<number, Cell>()
      for (const c of (m[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ca = parseAttrs(c[1])
        const { col } = splitRef(ca.r)
        delete ca.r
        let inner = c[2] ?? ''
        if (ca.t === 's') {
          const idx = Number(inner.match(/<v>(\d+)<\/v>/)?.[1] ?? -1)
          ca.t = 'inlineStr'
          inner = `<is>${shared[idx] ?? ''}</is>`
        }
        cells.set(col, { attrs: ca, inner })
      }
      this.rows.set(r, { attrs, cells })
    }
  }

  cell(ref: string) {
    const { col, row } = splitRef(ref)
    return this.rows.get(row)?.cells.get(col)
  }
  private ensure(ref: string) {
    const { col, row } = splitRef(ref)
    if (!this.rows.has(row)) this.rows.set(row, { attrs: {}, cells: new Map() })
    const r = this.rows.get(row)!
    if (!r.cells.has(col)) r.cells.set(col, { attrs: {}, inner: '' })
    return r.cells.get(col)!
  }
  text(ref: string) {
    const c = this.cell(ref)
    if (!c) return ''
    return c.attrs.t === 'inlineStr' || c.attrs.t === 'str' ? plainText(c.inner) : unesc(c.inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '')
  }
  clear(ref: string) {
    const c = this.cell(ref)
    if (!c) return
    delete c.attrs.t
    c.inner = ''
  }
  setString(ref: string, value: string | null | undefined) {
    if (!value) return this.clear(ref)
    const c = this.ensure(ref)
    c.attrs.t = 'inlineStr'
    c.inner = `<is><t xml:space="preserve">${esc(value)}</t></is>`
  }
  setRich(ref: string, parts: [string, string][]) {
    if (!parts.some(([, t]) => t)) return this.clear(ref)
    const c = this.ensure(ref)
    c.attrs.t = 'inlineStr'
    c.inner = richText(parts)
  }
  setNumber(ref: string, value: number | null | undefined) {
    if (value === null || value === undefined || !Number.isFinite(value)) return this.clear(ref)
    const c = this.ensure(ref)
    delete c.attrs.t
    c.inner = `<v>${value}</v>`
  }
  setFormula(ref: string, formula: string, cached: number) {
    const c = this.ensure(ref)
    delete c.attrs.t
    c.inner = `<f>${esc(formula)}</f><v>${cached}</v>`
  }
  /** Busca una celda cuyo texto cumpla la condición y devuelve su referencia */
  find(test: (text: string) => boolean) {
    for (const [r, row] of [...this.rows.entries()].sort((a, b) => a[0] - b[0])) {
      for (const col of [...row.cells.keys()].sort((a, b) => a - b)) {
        const ref = `${colName(col)}${r}`
        if (test(this.text(ref).trim())) return { ref, row: r, col }
      }
    }
    return null
  }
  serialize() {
    return [...this.rows.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([r, row]) => {
        const cells = [...row.cells.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([col, c]) => {
            const attrs = attrsXml({ r: `${colName(col)}${r}`, ...c.attrs })
            return c.inner ? `<c${attrs}>${c.inner}</c>` : `<c${attrs}/>`
          })
          .join('')
        return `<row${attrsXml({ r: String(r), ...row.attrs })}>${cells}</row>`
      })
      .join('')
  }
}

const cloneRow = (row: Row | undefined, keepValues = false): Row => ({
  attrs: { ...(row?.attrs ?? {}) },
  cells: new Map(
    [...(row?.cells ?? new Map<number, Cell>()).entries()].map(([k, c]) => [
      k,
      keepValues ? { attrs: { ...c.attrs }, inner: c.inner } : { attrs: { s: c.attrs.s ?? '0' }, inner: '' },
    ])
  ),
})

function shiftRef(ref: string, from: number, delta: number) {
  return ref.replace(/([A-Z]+)(\d+)/g, (_, c, r) => `${c}${Number(r) >= from ? Number(r) + delta : Number(r)}`)
}

// ---------- API ----------
/** Plantilla de la empresa: la subida por ella, la integrada (BBB) o la genérica */
export async function estimateTemplateFor(company: Company) {
  if (company.estimateTemplatePath) {
    try {
      return Buffer.from(await drive.use().getBytes(company.estimateTemplatePath))
    } catch {
      // archivo perdido: se usa la plantilla por defecto
    }
  }
  const builtin = BUILTIN_TEMPLATES[company.slug] ?? 'estimate-generic.xlsx'
  return readFile(app.makePath('resources', 'templates', builtin))
}

/** Comprueba que un .xlsx subido sirve como plantilla (lanza TemplateError si no) */
export async function assertValidTemplate(bytes: Buffer) {
  if (bytes.subarray(0, 4).toString('binary') !== 'PK\u0003\u0004') throw new TemplateError('No es un archivo .xlsx')
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch {
    throw new TemplateError('No es un archivo .xlsx')
  }
  if (Object.keys(zip.files).some((n) => /vbaProject|activeX|externalLink/i.test(n))) {
    throw new TemplateError('La plantilla no puede tener macros ni vínculos externos')
  }
  await locate(zip)
}

async function locate(zip: JSZip) {
  const workbook = await readPart(zip, 'xl/workbook.xml')
  const wbRels = await readPart(zip, 'xl/_rels/workbook.xml.rels')
  if (!workbook || !wbRels) throw new TemplateError('No es un libro de Excel')
  const sheets = [...workbook.matchAll(/<sheet\b([^>]*)\/>/g)].map((m) => parseAttrs(m[1]))
  const sheet = sheets.find((s) => unesc(s.name) === 'Billing Statement') ?? sheets[0]
  if (!sheet) throw new TemplateError('El libro no tiene hojas')
  const rel = [...wbRels.matchAll(/<Relationship\b([^>]*)\/>/g)].map((m) => parseAttrs(m[1])).find((r) => r.Id === sheet['r:id'])
  if (!rel) throw new TemplateError('Hoja no encontrada')
  const sheetPath = resolveTarget('xl/workbook.xml', rel.Target)
  const sheetXml = await readPart(zip, sheetPath)
  const sheetRels = await readPart(zip, relsPath(sheetPath))
  if (!sheetXml || !sheetRels) throw new TemplateError('La hoja no tiene una tabla de líneas')
  const tableRel = [...sheetRels.matchAll(/<Relationship\b([^>]*)\/>/g)]
    .map((m) => parseAttrs(m[1]))
    .find((r) => r.Type.endsWith('/table'))
  if (!tableRel) throw new TemplateError('La hoja no tiene una tabla de líneas')
  const tablePath = resolveTarget(sheetPath, tableRel.Target)
  const tableXml = await readPart(zip, tablePath)
  if (!tableXml) throw new TemplateError('La hoja no tiene una tabla de líneas')
  const tAttrs = parseAttrs(tableXml.match(/<table\b([^>]*)>/)?.[1] ?? '')
  const columns = [...tableXml.matchAll(/<tableColumn\b([^>]*?)(?:\/>|>)/g)].map((m) => unesc(parseAttrs(m[1]).name ?? ''))
  for (const c of REQUIRED_COLUMNS) {
    if (!columns.includes(c)) throw new TemplateError(`A la tabla le falta la columna "${c}"`)
  }
  if (tAttrs.totalsRowCount !== '1') throw new TemplateError('La tabla necesita una fila de totales')
  return { workbook, wbRels, sheetPath, sheetXml, sheetRels, tablePath, tableXml, tAttrs, columns }
}

/**
 * Rellena la plantilla con el presupuesto y devuelve el .xlsx.
 * Con estimate = null devuelve la plantilla limpia (cabecera de la empresa, sin datos).
 */
export async function renderEstimateXlsx(company: Company, estimate: Estimate | null, template?: Buffer) {
  const zip = await JSZip.loadAsync(template ?? (await estimateTemplateFor(company)))
  const { workbook, wbRels, sheetPath, sheetXml, sheetRels, tablePath, tableXml, tAttrs, columns } = await locate(zip)

  const sstXml = (await readPart(zip, 'xl/sharedStrings.xml')) ?? ''
  const shared = [...sstXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => m[1])
  const dataMatch = sheetXml.match(/<sheetData\/>|<sheetData>([\s\S]*?)<\/sheetData>/)
  if (!dataMatch) throw new TemplateError('Hoja vacía')
  const sheet = new Sheet(dataMatch[1] ?? '', shared)

  // ---- Tabla de líneas ----
  const [refStart, refEnd] = tAttrs.ref.split(':')
  const start = splitRef(refStart)
  const end = splitRef(refEnd)
  const headerRow = start.row
  const totalsRow = end.row
  const dataStart = headerRow + 1
  const capacity = totalsRow - dataStart
  const col = (name: (typeof REQUIRED_COLUMNS)[number]) => colName(start.col + columns.indexOf(name))
  const tName = tAttrs.displayName ?? tAttrs.name ?? 'Table1'
  const C = {
    date: col('Date'),
    desc: col('Description'),
    men: col('# of Men'),
    hours: col('Hours'),
    amount: col('Amount'),
    cost: col('Cost Code'),
    balance: col('Balance'),
  }

  const lines = (estimate?.$preloaded.lines ? estimate.lines : []).slice()
  // Una fila por línea y una fila de separación entre líneas, como en los Excel de BBB
  const layout: ('item' | 'header' | 'spacer')[] = []
  lines.forEach((l, i) => {
    layout.push(l.isSectionHeader ? 'header' : 'item')
    if (i < lines.length - 1) layout.push('spacer')
  })
  const needed = layout.length
  const total = Math.max(capacity, needed + 2)
  const delta = total - capacity

  const protoItem = cloneRow(sheet.rows.get(dataStart))
  const protoItemB = sheet.cell(`${C.desc}${dataStart}`)?.inner ?? ''
  const protoSpacer = cloneRow(sheet.rows.get(dataStart + 1) ?? sheet.rows.get(dataStart))
  const tplRow = (k: number) => sheet.rows.get(dataStart + Math.max(0, Math.min(k, capacity - 1)))

  // Filas por debajo de la tabla: se desplazan si hace falta más espacio
  if (delta > 0) {
    const moved = new Map<number, Row>()
    for (const [r, row] of sheet.rows) moved.set(r >= totalsRow ? r + delta : r, row)
    sheet.rows = moved
  }
  const newRows: Row[] = []
  for (let k = 0; k < total; k++) {
    if (k < needed) newRows.push(cloneRow(layout[k] === 'item' ? protoItem : protoSpacer))
    else if (k >= total - 2) newRows.push(cloneRow(tplRow(capacity - (total - k))))
    else newRows.push(cloneRow(tplRow(Math.min(k, capacity - 3))))
  }
  newRows.forEach((row, k) => sheet.rows.set(dataStart + k, row))
  const newTotals = totalsRow + delta

  const runs = runProps(protoItemB)
  const [unitProps, detailProps] = [runs[0] ?? '', runs[1] ?? runs[0] ?? '']
  let k = 0
  let hours = 0
  for (const l of lines) {
    const r = dataStart + k
    if (l.isSectionHeader) {
      sheet.setRich(`${C.desc}${r}`, [[unitProps, [l.unitLabel, l.description].filter(Boolean).join(' ')]])
    } else {
      const amount = round2(Number(l.amount))
      sheet.setString(`${C.date}${r}`, l.lineDate ? l.lineDate.toFormat('MM/dd/yyyy') : null)
      sheet.setRich(
        `${C.desc}${r}`,
        l.unitLabel && l.description
          ? [[unitProps, `${l.unitLabel}\n`], [detailProps, l.description]]
          : [[unitProps, l.unitLabel ?? l.description ?? '']]
      )
      sheet.setNumber(`${C.men}${r}`, l.men === null ? null : Number(l.men))
      sheet.setNumber(`${C.hours}${r}`, l.hours === null ? null : Number(l.hours))
      sheet.setNumber(`${C.amount}${r}`, amount)
      sheet.setString(`${C.cost}${r}`, l.costCode)
      sheet.setFormula(`${C.balance}${r}`, `+${tName}[[#This Row],[Amount]]`, amount)
      hours += Number(l.hours ?? 0)
    }
    k += l === lines[lines.length - 1] ? 1 : 2
  }
  const docTotal = round2(Number(estimate?.total ?? 0))
  sheet.setFormula(`${C.hours}${newTotals}`, `SUM(${tName}[Hours])`, round2(hours))
  sheet.setFormula(`${C.balance}${newTotals}`, `SUBTOTAL(109,${tName}[Balance])`, docTotal)

  // ---- Cabecera de la empresa (de la ficha, nunca del Excel) ----
  const [addr1, ...addrRest] = (company.address ?? '').split(/\r?\n/).map((s) => s.trim())
  sheet.setString('A1', (company.legalName || company.name).toUpperCase())
  sheet.setString('A2', addr1 || null)
  sheet.setString('A3', addrRest.join(', ') || null)
  for (const ref of ['B1', 'B2', 'B3']) sheet.clear(ref)
  const right = (label: RegExp, offset = 1) => {
    const hit = sheet.find((t) => label.test(t))
    return hit ? { ref: `${colName(hit.col + offset)}${hit.row}`, row: hit.row, col: hit.col + offset } : null
  }
  const phone = right(/^phone:?$/i)
  if (phone) sheet.setString(phone.ref, company.phone)
  const email = right(/^e-?mail:?$/i)
  if (email) {
    sheet.setString(email.ref, company.email)
    sheet.clear(`${colName(email.col + 1)}${email.row}`) // copia del valor en la celda combinada
  }

  // ---- Presupuesto ----
  const job = estimate?.$preloaded.job ? estimate.job : null
  const customer = estimate?.$preloaded.customer ? estimate.customer : null
  const workLabel = { interior: 'Interior Painting Work', exterior: 'Exterior Painting Work', other: 'Painting Work' }
  sheet.setString('A5', job ? job.address || job.name : null)
  sheet.setString('A6', job ? job.description || workLabel[job.workType as keyof typeof workLabel] || null : null)

  const numberCell = right(/^statement\s*#:?$/i)
  if (numberCell && !estimate) sheet.clear(numberCell.ref)
  else if (numberCell && estimate) {
    if (estimate.number !== null) sheet.setNumber(numberCell.ref, estimate.number)
    else sheet.setString(numberCell.ref, estimateLabel(estimate))
  }
  const dateCell = right(/^date:$/i)
  if (dateCell) sheet.setString(dateCell.ref, estimate ? estimate.issueDate.toFormat('MM/dd/yyyy') : null)
  const codeCell = right(/^customer id:?$/i)
  if (codeCell) {
    const code = customer?.externalCode ?? null
    if (code && /^\d+(\.\d+)?$/.test(code)) sheet.setNumber(codeCell.ref, Number(code))
    else sheet.setString(codeCell.ref, code)
  }
  const billTo = right(/^bill to:?$/i)
  if (billTo) {
    const c = colName(billTo.col)
    sheet.setString(`${c}${billTo.row}`, customer?.name ?? null)
    sheet.setString(`${c}${billTo.row + 1}`, customer?.address ?? null)
    sheet.setString(`${c}${billTo.row + 2}`, customer?.cityStateZip ?? null)
  }

  for (const [prefix, value] of [
    ['Reminder:', estimate?.reminderText ?? null],
    ['Terms:', estimate?.termsText ?? null],
  ] as const) {
    const hit = sheet.find((t) => t.startsWith(prefix))
    if (!hit) continue
    const props = runProps(sheet.cell(hit.ref)?.inner ?? '')
    const body = (value ?? '').trim().replace(new RegExp(`^${prefix}\\s*`, 'i'), '')
    sheet.setRich(hit.ref, [[props[0] ?? '', `${prefix} `], [props[1] ?? props[0] ?? '', body]])
  }
  const due = right(/^amount due:?$/i)
  if (due) sheet.setFormula(due.ref, `SUM(${tName}[Balance])`, docTotal)

  // ---- Reescritura de la hoja ----
  let xml = sheetXml.replace(dataMatch[0], `<sheetData>${sheet.serialize()}</sheetData>`)
  if (delta > 0) {
    xml = xml
      .replace(/<mergeCell ref="([^"]+)"/g, (_, r) => `<mergeCell ref="${shiftRef(r, totalsRow, delta)}"`)
      .replace(/<hyperlink ref="([^"]+)"/g, (_, r) => `<hyperlink ref="${shiftRef(r, totalsRow, delta)}"`)
      .replace(/sqref="([^"]+)"/g, (_, r) => `sqref="${shiftRef(r, totalsRow, delta)}"`)
  }
  const lastRow = Math.max(...sheet.rows.keys())
  xml = xml.replace(/<dimension ref="([A-Z]+)\d+:([A-Z]+)\d+"\/>/, `<dimension ref="$1${1}:$2${lastRow}"/>`)

  // Pie de página con los datos de la ficha
  const contact = [company.phone, company.email].filter(Boolean).join(' or ')
  const footer = contact ? `&C&10If you have any questions about this statement, please contact us at ${contact.replace(/&/g, '&&')}` : ''
  xml = xml.replace(/<oddFooter>[\s\S]*?<\/oddFooter>/, footer ? `<oddFooter>${esc(footer)}</oddFooter>` : '')

  // Vínculo del correo: se actualiza o se quita (nunca queda el de la plantilla)
  let rels = sheetRels
  const emailRef = email?.ref
  for (const m of [...xml.matchAll(/<hyperlink\b([^>]*?)\/>/g)]) {
    const h = parseAttrs(m[1])
    if (!h['r:id']) continue
    const relRe = new RegExp(`<Relationship\\b[^>]*Id="${h['r:id']}"[^>]*/>`)
    if (h.ref === emailRef && company.email) {
      rels = rels.replace(relRe, (r) => r.replace(/Target="[^"]*"/, `Target="mailto:${esc(company.email!)}"`))
    } else {
      xml = xml.replace(m[0], '')
      rels = rels.replace(relRe, '')
    }
  }
  xml = xml.replace(/<hyperlinks>\s*<\/hyperlinks>/, '')
  zip.file(sheetPath, xml)
  zip.file(relsPath(sheetPath), rels)

  // Tabla ampliada
  zip.file(tablePath, tableXml.replace(`ref="${tAttrs.ref}"`, `ref="${refStart}:${colName(end.col)}${newTotals}"`))
  // Todo el texto va en línea: no quedan textos de la plantilla en sharedStrings
  if (zip.file('xl/sharedStrings.xml')) {
    zip.file(
      'xl/sharedStrings.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="0" uniqueCount="0"/>'
    )
  }

  // Recalcular al abrir y sin calcChain (las celdas con fórmula cambiaron)
  zip.remove('xl/calcChain.xml')
  zip.file('xl/_rels/workbook.xml.rels', wbRels.replace(/<Relationship\b[^>]*calcChain[^>]*\/>/, ''))
  const types = await readPart(zip, '[Content_Types].xml')
  if (types) zip.file('[Content_Types].xml', types.replace(/<Override\b[^>]*calcChain[^>]*\/>/, ''))
  let wb = workbook.replace(/<mc:AlternateContent\b[\s\S]*?absPath[\s\S]*?<\/mc:AlternateContent>/, '')
  wb = /<calcPr\b/.test(wb)
    ? wb.replace(/<calcPr\b([^>]*?)\/>/, (_, a) => `<calcPr${a.replace(/\sfullCalcOnLoad="[^"]*"/, '')} fullCalcOnLoad="1"/>`)
    : wb.replace(/(<extLst>|<\/workbook>)/, '<calcPr fullCalcOnLoad="1"/>$1')
  zip.file('xl/workbook.xml', wb)

  // Metadatos: sin nombres de quien hizo la plantilla
  const core = await readPart(zip, 'docProps/core.xml')
  if (core) {
    const who = esc(company.legalName || company.name)
    zip.file(
      'docProps/core.xml',
      core
        .replace(/<dc:creator>[\s\S]*?<\/dc:creator>/, `<dc:creator>${who}</dc:creator>`)
        .replace(/<cp:lastModifiedBy>[\s\S]*?<\/cp:lastModifiedBy>/, `<cp:lastModifiedBy>${who}</cp:lastModifiedBy>`)
        .replace(/<cp:lastPrinted>[\s\S]*?<\/cp:lastPrinted>/, '')
    )
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
