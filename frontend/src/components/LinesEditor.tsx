import { useTranslation } from 'react-i18next'
import type { DocLine } from '../lib/types'
import { money, round2 } from '../lib/format'

export const emptyLine = (isSectionHeader = false): DocLine => ({
  lineDate: null,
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
}: {
  lines: DocLine[]
  onChange: (lines: DocLine[]) => void
  readOnly?: boolean
}) {
  const { t } = useTranslation()

  const update = (index: number, patch: Partial<DocLine>) =>
    onChange(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const remove = (index: number) => onChange(lines.filter((_, i) => i !== index))
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= lines.length) return
    const next = [...lines]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  const total = linesTotal(lines)

  return (
    <div className="space-y-3">
      {lines.length === 0 && <p className="text-sm text-slate-500">{t('lines.empty')}</p>}

      <div className="space-y-2">
        {lines.map((line, index) =>
          line.isSectionHeader ? (
            <div key={index} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
              <input
                className="input flex-1 font-semibold"
                aria-label={t('lines.section')}
                placeholder={t('lines.section')}
                value={line.description ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { description: e.target.value })}
              />
              {!readOnly && <RowButtons index={index} count={lines.length} move={move} remove={remove} />}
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
              <textarea
                className="input col-span-2 min-h-[2.5rem] md:order-last md:col-span-7"
                rows={Math.min(6, Math.max(1, (line.description ?? '').split('\n').length))}
                aria-label={t('lines.description')}
                placeholder={t('lines.description')}
                value={line.description ?? ''}
                disabled={readOnly}
                onChange={(e) => update(index, { description: strOrNull(e.target.value) })}
              />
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
                <div className="col-span-2 flex justify-end md:col-span-1">
                  <RowButtons index={index} count={lines.length} move={move} remove={remove} />
                </div>
              )}
            </div>
          )
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {!readOnly ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => onChange([...lines, emptyLine()])}>
              + {t('lines.add')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => onChange([...lines, emptyLine(true)])}>
              + {t('lines.addSection')}
            </button>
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

function RowButtons({
  index,
  count,
  move,
  remove,
}: {
  index: number
  count: number
  move: (i: number, d: -1 | 1) => void
  remove: (i: number) => void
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
      <button type="button" className={`${btn} text-red-600 hover:bg-red-50`} title={t('lines.remove')} aria-label={t('lines.remove')} onClick={() => remove(index)}>
        ✕
      </button>
    </div>
  )
}
