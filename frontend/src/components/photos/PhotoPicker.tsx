import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Modal from '../Modal'

/** Pantalla táctil (móvil/tablet): la cámara se abre con el input `capture` */
export const isTouchDevice = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true

const hasWebcamApi = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/**
 * Botones "Adjuntar" y "Tomar foto" y, en escritorio, zona para soltar archivos.
 * - Adjuntar: input file (varias si `multiple`).
 * - Tomar foto: en móvil, input con capture="environment" (cámara trasera);
 *   en escritorio, la cámara web con vista previa (getUserMedia) si existe.
 */
export default function PhotoPicker({
  onFiles,
  multiple = true,
  disabled = false,
  compact = false,
  dropZone = true,
  attachLabel,
  children,
}: {
  onFiles: (files: File[]) => void
  multiple?: boolean
  disabled?: boolean
  compact?: boolean
  dropZone?: boolean
  attachLabel?: string
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const attachInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [webcam, setWebcam] = useState(false)
  const touch = isTouchDevice()

  function pick(list: FileList | null) {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    if (files.length) onFiles(multiple ? files : files.slice(0, 1))
  }

  function takePhoto() {
    if (touch || !hasWebcamApi()) cameraInput.current?.click()
    else setWebcam(true)
  }

  const btn = compact ? 'btn-secondary px-2.5 py-1 text-xs' : 'btn-secondary'
  const buttons = (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={compact ? btn : 'btn-primary'} disabled={disabled} onClick={() => attachInput.current?.click()}>
        📎 {attachLabel ?? (multiple ? t('photos.attach') : t('photos.attachOne'))}
      </button>
      {(touch || hasWebcamApi()) && (
        <button type="button" className={btn} disabled={disabled} onClick={takePhoto}>
          📷 {t('photos.takePhoto')}
        </button>
      )}
      {children}
      <input
        ref={attachInput}
        type="file"
        accept="image/*,.heic,.heif"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          pick(e.target.files)
          e.target.value = ''
        }}
      />
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          pick(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )

  return (
    <>
      {dropZone && !touch ? (
        <div
          onDragOver={(e) => {
            if (disabled || !e.dataTransfer.types.includes('Files')) return
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            if (!e.dataTransfer.types.includes('Files')) return
            e.preventDefault()
            setDragging(false)
            if (!disabled) pick(e.dataTransfer.files)
          }}
          className={`flex flex-col items-start gap-2 rounded-lg border-2 border-dashed p-3 transition sm:flex-row sm:items-center sm:justify-between ${
            dragging ? 'border-brand bg-brand/5' : 'border-slate-200'
          }`}
        >
          {buttons}
          <span className="text-xs text-slate-500">{t('photos.dropHint')}</span>
        </div>
      ) : (
        buttons
      )}
      {webcam && (
        <WebcamModal
          onClose={() => setWebcam(false)}
          onCapture={(file) => {
            setWebcam(false)
            onFiles([file])
          }}
        />
      )}
    </>
  )
}

/** Cámara web en escritorio: vista previa, capturar, repetir o usar la foto */
function WebcamModal({ onClose, onCapture }: { onClose: () => void; onCapture: (file: File) => void }) {
  const { t } = useTranslation()
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shot, setShot] = useState<{ url: string; blob: Blob } | null>(null)

  useEffect(() => {
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((tr) => tr.stop())
        stream.current = s
        if (video.current) video.current.srcObject = s
      })
      .catch((err: DOMException) => setError(err?.name === 'NotAllowedError' ? t('photos.cameraDenied') : t('photos.cameraUnavailable')))
    return () => {
      cancelled = true
      stream.current?.getTracks().forEach((tr) => tr.stop())
    }
  }, [t])

  useEffect(() => () => {
    if (shot) URL.revokeObjectURL(shot.url)
  }, [shot])

  function capture() {
    const v = video.current
    if (!v || !v.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = v.videoWidth
    canvas.height = v.videoHeight
    canvas.getContext('2d')?.drawImage(v, 0, 0)
    canvas.toBlob((blob) => blob && setShot({ url: URL.createObjectURL(blob), blob }), 'image/jpeg', 0.92)
  }

  return (
    <Modal title={t('photos.takePhoto')} onClose={onClose} wide>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-lg bg-black">
            {/* El vídeo sigue montado para poder repetir la foto */}
            <video ref={video} autoPlay playsInline muted className={`mx-auto max-h-[60vh] ${shot ? 'hidden' : ''}`} />
            {shot && <img src={shot.url} alt={t('photos.preview')} className="mx-auto max-h-[60vh]" />}
          </div>
          <div className="flex justify-end gap-2">
            {shot ? (
              <>
                <button type="button" className="btn-secondary" onClick={() => setShot(null)}>
                  {t('photos.retake')}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onCapture(new File([shot.blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' }))}
                >
                  {t('photos.usePhoto')}
                </button>
              </>
            ) : (
              <button type="button" className="btn-primary" onClick={capture}>
                {t('photos.capture')}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
