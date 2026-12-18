import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import TranslateButton from './TranslateButton'
import type { DocLine } from '../lib/types'
import { money, round2 } from '../lib/format'

export const emptyLine = (isSectionHeader = false, lineDate: string | null = null): DocLine => ({
  lineDate: isSectionHeader ? null : lineDate,
  unitLabel: null,
  description: isSectionHeader ? '' : null,
  men: null,
  hours: null,
  amount: 0,
  costCode: null,
  isSectionHeader,
})

/** Igual que el backend: los subtítulos no suman */
export const linesTotal = (lines: DocLine[]) =>
  round2(lines.reduce((sum, l) => sum + (l.isSectionHeader ? 0 : Number(l.amount) || 0), 0))

/** Inserta una copia idéntica de la línea justo debajo */
export function duplicateLine(lines: DocLine[], index: number): DocLine[] {
  const next = [...lines]
  next.splice(index + 1, 0, { ...lines[index] })
  return next
}

/** Copia las líneas indicadas al final, en el orden en que aparecen */
export function duplicateLines(lines: DocLine[], indexes: number[]): DocLine[] {
  const copies = [...new Set(indexes)]
    .filter((i) => i >= 0 && i < lines.length)
    .sort((a, b) => a - b)
    .map((i) => ({ ...lines[i] }))
  return [...lines, ...copies]
}

const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v))
const strOrNull = (v: string) => (v === '' ? null : v)

/**
 * Editor de líneas del presupuesto / invoice. En pantallas pequeñas cada
 * línea se muestra como una tarjeta; en escritorio, como una tabla.
 */
export default function LinesEditor({
  lines,
  onChange,
  readOnly = false,
  defaultDate = null,
}: {
  lines: DocLine[]
  onChange: (lines: DocLine[]) => void
  readOnly?: boolean
  /** Fecha con la que nacen las líneas nuevas (la de la cabecera del documento) */
  defaultDate?: string | null
}) {
  const { t } = useTranslation()
  // Selección por índice: se limpia en cada cambio de estructura (añadir, borrar, mover, duplicar)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [focusIndex, setFocusIndex] = useState<number | null>(null)
  const descRefs = useRef<Map<number, HTMLTextAreaElement | HTMLInputElement>>(new Map())

  useEffect(() => {
    if (focusIndex === null) return
    const el = descRefs.current.get(focusIndex)
    if (el) {
      el.focus()
      const end = el.value.length
      el.setSelectionRange(end, end)
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    setFocusIndex(null)
  }, [focusIndex, lines])

  const structural = (next: DocLine[]) => {
    setSelected(new Set())
    onChange(next)
  }
  const toggle = (index: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  const duplicate = (index: number) => {
    structural(duplicateLine(lines, index))
    setFocusIndex(index + 1)
  }
  const duplicateSelected = () => {
    if (selected.size === 0) return
    structural(duplicateLines(lines, [...selected]))
    setFocusIndex(lines.length)
  }

  const update = (index: number, patch: Partial<DocLine>) =>
    onChange(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const remove = (index: number) => structural(lines.filter((_, i) => i !== index))
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= lines.length) return
    const next = [...lines]
    ;[next[index], next[target]] = [next[target], next[index]]
    structural(next)
  }

  const total = linesTotal(lines)

  return (
    <div className="space-y-3">
      {lines.length === 0 && <p className="text-sm text-slate-500">{t('lines.empty')}</p>}

      <div className="space-y-2">
        {lines.map((line, index) =>
          line.isSectionHeader ? (
            <div key={index} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
              {!readOnly && <SelectBox index={index} checked={selected.has(index)} toggle={toggle} />}
              <input
                ref={(el) => setRef(descRefs.current, index, el)}
                className="input flex-1 font-semibold"
                aria-label={t('lines.section')}
                placeholder={t('lines.section')}
                value={line.description ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { description: e.target.value })}
              />
              <TranslateButton
                value={line.description}
                disabled={readOnly}
                onChange={(text) => update(index, { description: text })}
              />
              {!readOnly && (
                <RowButtons index={index} count={lines.length} move={move} remove={remove} duplicate={duplicate} />
              )}
            </div>
          ) : (
            <div
              key={index}
              className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-2 md:grid-cols-[9.5rem_9rem_5.5rem_5.5rem_8rem_1fr_auto] md:items-start"
            >
              <input
                type="date"
                className="input"
                aria-label={t('lines.date')}
                value={line.lineDate ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { lineDate: strOrNull(e.target.value) })}
              />
              <input
                className="input"
                aria-label={t('lines.unit')}
                placeholder={t('lines.unit')}
                value={line.unitLabel ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { unitLabel: strOrNull(e.target.value) })}
              />
              <div className="col-span-2 md:order-last md:col-span-7">
                <textarea
                  ref={(el) => setRef(descRefs.current, index, el)}
                  className="input min-h-[2.5rem]"
                  rows={Math.min(6, Math.max(1, (line.description ?? '').split('\n').length))}
                  aria-label={t('lines.description')}
                  placeholder={t('lines.description')}
                  value={line.description ?? ''}
                  disabled={readOnly}
                  onChange={(e) => update(index, { description: strOrNull(e.target.value) })}
                />
                <TranslateButton
                  className="mt-1"
                  value={line.description}
                  disabled={readOnly}
                  onChange={(text) => update(index, { description: strOrNull(text) })}
                />
              </div>
              <input
                type="number"
                min={0}
                step="0.5"
                className="input"
                aria-label={t('lines.men')}
                placeholder={t('lines.men')}
                value={line.men ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { men: numOrNull(e.target.value) })}
              />
              <input
                type="number"
                min={0}
                step="0.25"
                className="input"
                aria-label={t('lines.hours')}
                placeholder={t('lines.hours')}
                value={line.hours ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { hours: numOrNull(e.target.value) })}
              />
              <input
                type="number"
                step="0.01"
                className="input text-right font-medium"
                aria-label={t('lines.amount')}
                placeholder={t('lines.amount')}
                value={line.amount === 0 && !readOnly ? '' : line.amount}
                disabled={readOnly}
                onChange={(e) => update(index, { amount: Number(e.target.value) || 0 })}
              />
              <input
                className="input"
                aria-label={t('lines.costCode')}
                placeholder={t('lines.costCode')}
                value={line.costCode ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { costCode: strOrNull(e.target.value) })}
              />
              {!readOnly && (
                <div className="col-span-2 flex items-center justify-between md:col-span-1 md:justify-end">
                  <SelectBox index={index} checked={selected.has(index)} toggle={toggle} />
                  <RowButtons index={index} count={lines.length} move={move} remove={remove} duplicate={duplicate} />
                </div>
              )}
            </div>
          )
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {!readOnly ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => structural([...lines, emptyLine(false, defaultDate || null)])}>
              + {t('lines.add')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => structural([...lines, emptyLine(true)])}>
              + {t('lines.addSection')}
            </button>
            {selected.size > 0 && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={duplicateSelected}
                  data-testid="duplicate-selected"
                >
                  <CopyIcon /> {t('lines.duplicateSelected', { count: selected.size })}
                </button>
                <button
                  type="button"
                  className="rounded px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-100"
                  onClick={() => setSelected(new Set())}
                >
                  {t('lines.clearSelection')}
                </button>
              </>
            )}
          </div>
        ) : (
          <span />
        )}
        <p className="text-right text-lg">
          <span className="mr-3 text-slate-500">{t('lines.total')}</span>
          <span className="font-semibold text-slate-900" data-testid="lines-total">
            {money(total)}
          </span>
        </p>
      </div>
    </div>
  )
}

function setRef<T>(map: Map<number, T>, index: number, el: T | null) {
  if (el) map.set(index, el)
  else map.delete(index)
}

function CopyIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="inline h-4 w-4 align-[-3px]"
    >
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7" />
    </svg>
  )
}

function SelectBox({ index, checked, toggle }: { index: number; checked: boolean; toggle: (i: number) => void }) {
  const { t } = useTranslation()
  return (
    <label className="flex shrink-0 cursor-pointer items-center p-1.5" title={t('lines.select')}>
      <input
        type="checkbox"
        className="h-4 w-4"
        aria-label={t('lines.select')}
        checked={checked}
        onChange={() => toggle(index)}
      />
    </label>
  )
}

function RowButtons({
  index,
  count,
  move,
  remove,
  duplicate,
}: {
  index: number
  count: number
  move: (i: number, d: -1 | 1) => void
  remove: (i: number) => void
  duplicate: (i: number) => void
}) {
  const { t } = useTranslation()
  const btn = 'rounded px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-30'
  return (
    <div className="flex shrink-0 gap-0.5">
      <button type="button" className={btn} title={t('lines.moveUp')} aria-label={t('lines.moveUp')} disabled={index === 0} onClick={() => move(index, -1)}>
        ↑
      </button>
      <button type="button" className={btn} title={t('lines.moveDown')} aria-label={t('lines.moveDown')} disabled={index === count - 1} onClick={() => move(index, 1)}>
        ↓
      </button>
      <button type="button" className={btn} title={t('lines.duplicate')} aria-label={t('lines.duplicate')} onClick={() => duplicate(index)}>
        <CopyIcon />
      </button>
      <button type="button" className={`${btn} text-red-600 hover:bg-red-50`} title={t('lines.remove')} aria-label={t('lines.remove')} onClick={() => remove(index)}>
        ✕
      </button>
    </div>
  )
}
