import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../lib/api'
import { compressImage, MAX_UPLOAD_BYTES, uploadErrorMessage, uploadWithProgress } from '../../lib/imageUpload'

export type QueueStatus = 'waiting' | 'compressing' | 'uploading' | 'done' | 'error' | 'cancelled'

export interface QueueItem {
  key: number
  name: string
  progress: number
  status: QueueStatus
  error?: string
}

/** Destino de cada archivo: ruta, nombre del campo y campos extra (p. ej. la posición) */
export type UploadTarget = { path: string; field: string; fields?: Record<string, string> }

let nextKey = 1

/**
 * Cola de subida: comprime cada foto en el navegador y la sube de una en una (así las
 * posiciones de "insertar aquí" quedan en orden), con progreso y cancelar por archivo.
 */
export function useUploadQueue<T = unknown>() {
  const { t } = useTranslation()
  const [items, setItems] = useState<QueueItem[]>([])
  const aborts = useRef(new Map<number, () => void>())
  const cancelled = useRef(new Set<number>())

  const patch = (key: number, change: Partial<QueueItem>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...change } : it)))

  const run = useCallback(
    async (files: File[], target: (file: File, index: number) => UploadTarget, onUploaded?: (data: T) => void) => {
      const batch = files.map((f) => ({ key: nextKey++, name: f.name, progress: 0, status: 'waiting' as QueueStatus }))
      setItems((list) => [...list.filter((it) => it.status !== 'done'), ...batch])
      const results: T[] = []
      let uploadedIndex = 0
      for (const [i, file] of files.entries()) {
        const { key } = batch[i]
        if (cancelled.current.has(key)) continue
        try {
          patch(key, { status: 'compressing' })
          const ready = await compressImage(file)
          if (cancelled.current.has(key)) continue
          if (ready.size > MAX_UPLOAD_BYTES) {
            patch(key, { status: 'error', error: t('photos.tooBig') })
            continue
          }
          const { path, field, fields } = target(ready, uploadedIndex)
          const form = new FormData()
          form.append(field, ready, ready.name)
          for (const [k, v] of Object.entries(fields ?? {})) form.append(k, v)
          patch(key, { status: 'uploading' })
          const handle = uploadWithProgress<T>(path, form, (fraction) => patch(key, { progress: fraction }))
          aborts.current.set(key, handle.abort)
          const data = await handle.promise
          uploadedIndex++
          results.push(data)
          onUploaded?.(data)
          patch(key, { status: 'done', progress: 1 })
        } catch (err) {
          if (cancelled.current.has(key)) patch(key, { status: 'cancelled' })
          else patch(key, { status: 'error', error: uploadErrorMessage(err, errorMessage) })
        } finally {
          aborts.current.delete(key)
        }
      }
      return results
    },
    [t]
  )

  const cancel = useCallback((key: number) => {
    cancelled.current.add(key)
    aborts.current.get(key)?.()
    setItems((list) =>
      list.map((it) => (it.key === key && !['done', 'error'].includes(it.status) ? { ...it, status: 'cancelled' } : it))
    )
  }, [])

  const clearFinished = useCallback(
    () => setItems((list) => list.filter((it) => !['done', 'error', 'cancelled'].includes(it.status))),
    []
  )

  const busy = items.some((it) => ['waiting', 'compressing', 'uploading'].includes(it.status))
  return { items, run, cancel, clearFinished, busy }
}

/** Lista de la cola con barra de progreso y botón cancelar */
export function UploadQueueList({
  items,
  onCancel,
  onClear,
}: {
  items: QueueItem[]
  onCancel: (key: number) => void
  onClear: () => void
}) {
  const { t } = useTranslation()
  if (!items.length) return null
  const finished = items.some((it) => ['done', 'error', 'cancelled'].includes(it.status))
  return (
    <div className="mt-3 space-y-1.5" aria-live="polite">
      {items.map((it) => (
        <div key={it.key} className="rounded-lg border border-slate-200 px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate font-medium text-slate-700">{it.name}</span>
            <span
              className={`shrink-0 ${
                it.status === 'error' ? 'text-red-600' : it.status === 'done' ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {it.status === 'uploading' ? `${Math.round(it.progress * 100)} %` : t(`photos.status.${it.status}`)}
            </span>
            {['waiting', 'compressing', 'uploading'].includes(it.status) && (
              <button
                type="button"
                onClick={() => onCancel(it.key)}
                className="shrink-0 rounded px-1.5 text-slate-500 hover:bg-slate-100"
                aria-label={t('photos.cancel')}
                title={t('photos.cancel')}
              >
                ✕
              </button>
            )}
          </div>
          {['compressing', 'uploading', 'done'].includes(it.status) && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${it.status === 'done' ? 'bg-emerald-500' : 'bg-brand'}`}
                style={{ width: `${Math.max(it.status === 'compressing' ? 5 : 0, it.progress * 100)}%` }}
              />
            </div>
          )}
          {it.error && <p className="mt-1 text-red-600">{it.error}</p>}
        </div>
      ))}
      {finished && (
        <button type="button" onClick={onClear} className="text-xs text-slate-500 hover:underline">
          {t('photos.clearList')}
        </button>
      )}
    </div>
  )
}
