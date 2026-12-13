import { DateTime } from 'luxon'

/**
 * Línea de presupuesto o invoice tal como llega de la API / del importador.
 */
export type LineInput = {
  lineDate?: DateTime | string | null
  unitLabel?: string | null
  description?: string | null
  men?: number | null
  hours?: number | null
  amount?: number | null
  costCode?: string | null
  isSectionHeader?: boolean
}

export const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

/**
 * Normaliza las líneas para guardarlas: posición, importes redondeados y los
 * subtítulos de sección ("Additional Work:") siempre con importe 0.
 */
export function normalizeLines(lines: LineInput[]) {
  return lines.map((line, index) => {
    const header = Boolean(line.isSectionHeader)
    const date =
      typeof line.lineDate === 'string' ? DateTime.fromISO(line.lineDate) : (line.lineDate ?? null)
    return {
      position: index + 1,
      lineDate: date && date.isValid ? date : null,
      unitLabel: line.unitLabel?.trim() || null,
      description: line.description?.trim() || null,
      men: header ? null : (line.men ?? null),
      hours: header ? null : (line.hours ?? null),
      amount: header ? 0 : round2(Number(line.amount ?? 0)),
      costCode: line.costCode?.trim() || null,
      isSectionHeader: header,
    }
  })
}

/**
 * Total = suma de los importes de las líneas que no son subtítulos.
 * (Por ahora no hay impuestos: subtotal = total.)
 */
export function computeTotals(lines: { amount: number; isSectionHeader: boolean }[]) {
  const subtotal = round2(
    lines.filter((l) => !l.isSectionHeader).reduce((sum, l) => sum + Number(l.amount || 0), 0)
  )
  return { subtotal, total: subtotal }
}
