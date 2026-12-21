import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Modal from '../Modal'

/**
 * Lienzo para firmar con el dedo, el lápiz o el ratón. Devuelve un PNG transparente en
 * data URL (el servidor lo recorta al trazo y lo reduce).
 */
export function SignatureCanvas({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)

  // Tamaño real del lienzo = tamaño en pantalla × densidad de píxeles (trazo nítido)
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let fittedWidth = 0
    const fit = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1)
      const { width, height } = el.getBoundingClientRect()
      // Solo al cambiar el ancho (girar el teléfono): abrir el teclado cambia el alto
      // de la ventana y no debe borrar la firma
      if (!width || !height || Math.round(width) === fittedWidth) return
      fittedWidth = Math.round(width)
      el.width = Math.round(width * ratio)
      el.height = Math.round(height * ratio)
      const ctx = el.getContext('2d')!
      ctx.scale(ratio, ratio)
      ctx.lineWidth = 2.6
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#111827'
      setEmpty(true)
      onChange(null)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [onChange])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const p = point(e)
    last.current = p
    const ctx = e.currentTarget.getContext('2d')!
    ctx.beginPath()
    ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2)
    ctx.fillStyle = '#111827'
    ctx.fill()
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !last.current) return
    e.preventDefault()
    const ctx = e.currentTarget.getContext('2d')!
    const p = point(e)
    const mid = { x: (last.current.x + p.x) / 2, y: (last.current.y + p.y) / 2 }
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    ctx.quadraticCurveTo(last.current.x, last.current.y, mid.x, mid.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
  }

  function end() {
    if (!drawing.current) return
    drawing.current = false
    last.current = null
    setEmpty(false)
    onChange(canvas.current!.toDataURL('image/png'))
  }

  function clear() {
    const el = canvas.current!
    el.getContext('2d')!.clearRect(0, 0, el.width, el.height)
    setEmpty(true)
    onChange(null)
  }

  return (
    <div>
      <div className="relative rounded-lg border-2 border-dashed border-slate-300 bg-white">
        <canvas
          ref={canvas}
          aria-label={t('signatures.padLabel')}
          className="block h-48 w-full cursor-crosshair touch-none select-none sm:h-56"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
        />
        <div className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-slate-300" />
        {empty && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-400">
            {t('signatures.signHere')}
          </span>
        )}
      </div>
      <div className="mt-2 flex justify-end">
        <button type="button" className="btn-secondary px-3 py-1.5 text-sm" onClick={clear} disabled={empty}>
          {t('signatures.clear')}
        </button>
      </div>
    </div>
  )
}

/** Ventana para firmar: lienzo, nombre opcional de quien firma y guardar */
export default function SignaturePadModal({
  title,
  help,
  defaultName,
  withName = true,
  onClose,
  onSave,
}: {
  title: string
  help?: string
  defaultName?: string | null
  withName?: boolean
  onClose: () => void
  onSave: (image: string, name: string | null) => Promise<void>
}) {
  const { t } = useTranslation()
  const [image, setImage] = useState<string | null>(null)
  const [name, setName] = useState(defaultName ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (!image) return
    setSaving(true)
    setError(null)
    try {
      await onSave(image, name.trim() || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="space-y-3">
        {help && <p className="text-sm text-slate-600">{help}</p>}
        <SignatureCanvas onChange={setImage} />
        {withName && (
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">{t('signatures.signerName')}</span>
            <input className="input" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn-primary" disabled={!image || saving} onClick={save}>
            {saving ? t('common.saving') : t('signatures.accept')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
