import { useTranslation } from 'react-i18next'

/** Casilla "Recordar mis datos en este dispositivo" + enlace "¿No eres tú? Borrar" */
export default function RememberMe({
  id,
  remember,
  onRememberChange,
  showForget,
  onForget,
}: {
  id: string
  remember: boolean
  onRememberChange: (v: boolean) => void
  showForget: boolean
  onForget: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-600">
      <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-1.5">
        <input id={id} type="checkbox" className="size-3.5" checked={remember} onChange={(e) => onRememberChange(e.target.checked)} />
        {t('public.visitor.remember')}
      </label>
      {showForget && (
        <button type="button" onClick={onForget} className="text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline">
          {t('public.visitor.notYou')}
        </button>
      )}
    </div>
  )
}
