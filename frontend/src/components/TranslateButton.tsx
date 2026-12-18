import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../lib/api'

type Lang = 'en' | 'es'

/**
 * Botón «EN⇄ES» para un campo de texto libre: traduce su contenido entre
 * español e inglés (POST /translate) y lo reemplaza. Tras traducir ofrece
 * «Deshacer» mientras el texto no se haya vuelto a editar.
 *
 * Sin `target` el servidor detecta el idioma y traduce al otro.
 * No usarlo en nombres, direcciones, correos, teléfonos, montos, fechas ni códigos.
 */
export default function TranslateButton({
  value,
  onChange,
  target,
  disabled = false,
  className = '',
}: {
  value: string | null | undefined
  onChange: (text: string) => void
  target?: Lang
  disabled?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ before: string; after: string; target: Lang } | null>(null)

  const text = value ?? ''
  const canUndo = undo !== null && undo.after === text
  if (disabled) return null

  async function run() {
    if (!text.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ text: string; target: Lang }>('/translate', {
        method: 'POST',
        body: target ? { text, target } : { text },
      })
      // El servidor recorta los bordes: se conservan los espacios y saltos de línea originales
      const lead = text.match(/^\s*/)?.[0] ?? ''
      const trail = text.slice(lead.length).match(/\s*$/)?.[0] ?? ''
      const translated = lead + res.text.trim() + trail
      setUndo({ before: text, after: translated, target: res.target })
      onChange(translated)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-2 text-xs ${className}`}>
      <button
        type="button"
        data-testid="translate-button"
        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-medium text-slate-600 hover:border-brand hover:text-brand disabled:opacity-50"
        title={target ? t(`translate.tooltipTo.${target}`) : t('translate.tooltip')}
        aria-label={target ? t(`translate.tooltipTo.${target}`) : t('translate.tooltip')}
        disabled={busy || !text.trim()}
        onClick={(e) => {
          e.preventDefault()
          void run()
        }}
      >
        <TranslateIcon />
        {busy ? t('translate.working') : t('translate.button')}
      </button>
      {canUndo && (
        <>
          <span className="text-emerald-700" role="status">
            ✓ {t('translate.done', { lang: t(`translate.lang.${undo.target}`) })}
          </span>
          <button
            type="button"
            className="text-slate-500 underline hover:text-slate-800"
            title={t('translate.undoTooltip')}
            onClick={(e) => {
              e.preventDefault()
              onChange(undo.before)
              setUndo(null)
            }}
          >
            {t('translate.undo')}
          </button>
        </>
      )}
      {error && (
        <span className="text-red-600" role="alert">
          {error}
        </span>
      )}
    </span>
  )
}

function TranslateIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path d="M4 5h8M8 3v2m2 0c-.6 3.6-2.8 6.6-6 8m2-4c1 2 2.8 3.6 5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 21l4.5-10L21 21m-7.5-3h6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
