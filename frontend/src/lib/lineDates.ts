/** Lo mínimo de una línea que hace falta para manejar su fecha */
interface DatedLine {
  lineDate: string | null
  isSectionHeader?: boolean
}

/**
 * Cuando cambia la fecha de la cabecera, las líneas que seguían a la cabecera
 * (sin fecha, o con la fecha anterior de la cabecera) pasan a la nueva fecha.
 * Las que tienen otra fecha se escribieron a mano y se respetan. Los
 * subtítulos no llevan fecha.
 */
export function followHeaderDate<T extends DatedLine>(lines: T[], previous: string, next: string): T[] {
  if (previous === next) return lines
  return lines.map((l) =>
    !l.isSectionHeader && (!l.lineDate || l.lineDate === previous) ? { ...l, lineDate: next || null } : l
  )
}
