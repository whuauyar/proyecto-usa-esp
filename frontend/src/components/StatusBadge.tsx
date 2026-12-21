import { useTranslation } from 'react-i18next'

const COLORS: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  sent: 'bg-sky-100 text-sky-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-700',
  invoiced: 'bg-violet-100 text-violet-800',
  issued: 'bg-amber-100 text-amber-800',
  paid: 'bg-emerald-100 text-emerald-800',
  void: 'bg-slate-200 text-slate-500 line-through',
  signed: 'bg-emerald-100 text-emerald-800',
  active: 'bg-emerald-100 text-emerald-800',
  on_hold: 'bg-amber-100 text-amber-800',
  completed: 'bg-slate-100 text-slate-700',
}

export default function StatusBadge({
  kind,
  status,
}: {
  kind: 'estimate' | 'invoice' | 'job' | 'contract' | 'receipt'
  status: string
}) {
  const { t } = useTranslation()
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${
        COLORS[status] ?? 'bg-slate-100 text-slate-700'
      }`}
    >
      {t(`status.${kind}.${status}`)}
    </span>
  )
}
