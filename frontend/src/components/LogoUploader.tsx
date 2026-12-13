import { useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { useTranslation } from 'react-i18next'

export const LOGO_MAX_BYTES = 2 * 1024 * 1024
export const LOGO_ACCEPT = '.png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp'
const ALLOWED_EXT = ['png', 'jpg', 'jpeg', 'svg', 'webp']

/**
 * Selector de logo: clic o arrastrar y soltar, vista previa y botón para quitar.
 * No sube nada por sí mismo: avisa al formulario con onChange.
 *   file = File   → subir este archivo
 *   file = null   → quitar el logo actual
 *   (sin cambios) → no se llama a onChange
 */
export default function LogoUploader({
  currentUrl,
  onChange,
  error,
}: {
  currentUrl: string | null
  onChange: (file: File | null) => void
  error?: string
}) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(currentUrl)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function pick(file: File | undefined) {
    if (!file) return
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!ALLOWED_EXT.includes(ext)) {
      setLocalError(t('logo.errors.type'))
      return
    }
    if (file.size > LOGO_MAX_BYTES) {
      setLocalError(t('logo.errors.size'))
      return
    }
    setLocalError(null)
    setPreview(URL.createObjectURL(file))
    onChange(file)
  }

  function remove() {
    setPreview(null)
    setLocalError(null)
    if (inputRef.current) inputRef.current.value = ''
    onChange(null)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    pick(event.dataTransfer.files?.[0])
  }

  const shownError = localError ?? error

  return (
    <div>
      <span className="label">{t('logo.label')}</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div
          role="button"
          tabIndex={0}
          aria-label={t('logo.choose')}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex min-h-28 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 py-4 text-center text-sm transition ${
            dragging ? 'border-brand bg-brand/5' : 'border-slate-300 hover:border-brand hover:bg-slate-50'
          }`}
        >
          {preview ? (
            <img src={preview} alt={t('logo.preview')} className="max-h-20 max-w-full object-contain" />
          ) : (
            <span className="text-2xl text-slate-400">⬆</span>
          )}
          <span className="font-medium text-slate-700">{t('logo.drop')}</span>
          <span className="text-xs text-slate-500">{t('logo.hint')}</span>
        </div>
        {preview && (
          <button type="button" className="btn-secondary" onClick={remove}>
            {t('logo.remove')}
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={LOGO_ACCEPT}
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {shownError && <span className="mt-1 block text-xs text-red-600">{shownError}</span>}
    </div>
  )
}
