import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { DocumentPhoto, PhotoStage } from '../../lib/types'
import Modal from '../Modal'
import TranslateButton from '../TranslateButton'
import PhotoPicker from './PhotoPicker'
import { UploadQueueList, useUploadQueue } from './useUploadQueue'

const STAGES: PhotoStage[] = ['before', 'after']

/**
 * Fotos "Antes" y "Después" de un contrato o recibo: adjuntar o tomar con la cámara del
 * teléfono (en la app abre la cámara trasera), ver en grande y borrar.
 */
export default function DocumentPhotos({
  basePath,
  photos,
  editable,
  onChanged,
}: {
  /** p. ej. /contracts/12 */
  basePath: string
  photos: DocumentPhoto[]
  editable: boolean
  onChanged: () => Promise<void> | void
}) {
  const { t } = useTranslation()
  const [viewing, setViewing] = useState<DocumentPhoto | null>(null)
  const [error, setError] = useState<string | null>(null)

  return (
    <section className="card space-y-3 p-5">
      <h2 className="font-semibold text-slate-900">📷 {t('docPhotos.title')}</h2>
      <div className="grid gap-5 lg:grid-cols-2">
        {STAGES.map((stage) => (
          <StageColumn
            key={stage}
            stage={stage}
            basePath={basePath}
            photos={photos.filter((p) => p.stage === stage)}
            editable={editable}
            onChanged={onChanged}
            onView={setViewing}
            onError={setError}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {viewing && (
        <Modal title={t(`docPhotos.stages.${viewing.stage}`)} onClose={() => setViewing(null)} wide>
          <img src={viewing.url} alt={t(`docPhotos.stages.${viewing.stage}`)} className="mx-auto max-h-[75vh] rounded" />
          <p className="mt-2 text-right text-xs">
            <a href={viewing.originalUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">
              {t('docPhotos.original')}
            </a>
          </p>
        </Modal>
      )}
    </section>
  )
}

function StageColumn({
  stage,
  basePath,
  photos,
  editable,
  onChanged,
  onView,
  onError,
}: {
  stage: PhotoStage
  basePath: string
  photos: DocumentPhoto[]
  editable: boolean
  onChanged: () => Promise<void> | void
  onView: (p: DocumentPhoto) => void
  onError: (e: string | null) => void
}) {
  const { t } = useTranslation()
  const queue = useUploadQueue<DocumentPhoto>()

  async function upload(files: File[]) {
    onError(null)
    await queue.run(files, () => ({ path: `${basePath}/photos`, field: 'photo', fields: { stage } }))
    await onChanged()
  }

  async function remove(p: DocumentPhoto) {
    if (!confirm(t('docPhotos.confirmDelete'))) return
    onError(null)
    try {
      await api(`${basePath}/photos/${p.id}`, { method: 'DELETE' })
      await onChanged()
    } catch (err) {
      onError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-700">
        {t(`docPhotos.stages.${stage}`)} <span className="font-normal text-slate-400">({photos.length})</span>
      </h3>
      {photos.length > 0 ? (
        <ul className="space-y-2">
          {photos.map((p) => (
            <PhotoRow key={p.id} photo={p} basePath={basePath} editable={editable} onView={onView} onRemove={remove} onError={onError} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-400">{t('docPhotos.none')}</p>
      )}
      {editable && <PhotoPicker onFiles={upload} compact dropZone={false} disabled={queue.busy} />}
      <UploadQueueList items={queue.items} onCancel={queue.cancel} onClear={queue.clearFinished} />
    </div>
  )
}

/** Una línea por foto: miniatura, descripción (se guarda al salir del campo) y borrar */
function PhotoRow({
  photo,
  basePath,
  editable,
  onView,
  onRemove,
  onError,
}: {
  photo: DocumentPhoto
  basePath: string
  editable: boolean
  onView: (p: DocumentPhoto) => void
  onRemove: (p: DocumentPhoto) => void
  onError: (e: string | null) => void
}) {
  const { t } = useTranslation()
  const [caption, setCaption] = useState(photo.caption ?? '')
  const [saved, setSaved] = useState(photo.caption ?? '')
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')

  useEffect(() => {
    setCaption(photo.caption ?? '')
    setSaved(photo.caption ?? '')
  }, [photo.caption])

  async function save(value = caption) {
    const next = value.trim()
    if (next === saved.trim()) return
    setState('saving')
    onError(null)
    try {
      const updated = await api<DocumentPhoto>(`${basePath}/photos/${photo.id}`, { method: 'PATCH', body: { caption: next || null } })
      setSaved(updated.caption ?? '')
      setState('saved')
    } catch (err) {
      setState('idle')
      onError(errorMessage(err))
    }
  }

  return (
    <li className="flex gap-3 rounded-lg border border-slate-200 p-2">
      <button type="button" className="size-20 shrink-0 overflow-hidden rounded bg-slate-100 sm:size-24" onClick={() => onView(photo)} aria-label={t('docPhotos.view')}>
        <img src={photo.thumbUrl} alt={caption} loading="lazy" className="h-full w-full object-cover" />
      </button>
      <div className="min-w-0 flex-1">
        {editable ? (
          <>
            <textarea
              className="input min-h-16 text-sm"
              rows={2}
              maxLength={500}
              placeholder={t('docPhotos.captionPh')}
              aria-label={t('docPhotos.caption')}
              value={caption}
              onChange={(e) => {
                setCaption(e.target.value)
                setState('idle')
              }}
              onBlur={() => void save()}
            />
            <div className="mt-1 flex items-center gap-2">
              <TranslateButton
                value={caption}
                onChange={(text) => {
                  const v = text.slice(0, 500)
                  setCaption(v)
                  void save(v)
                }}
              />
              {state === 'saving' && <span className="text-xs text-slate-500">{t('common.saving')}</span>}
              {state === 'saved' && <span className="text-xs text-emerald-700">✓ {t('docPhotos.captionSaved')}</span>}
            </div>
          </>
        ) : (
          <p className="whitespace-pre-line text-sm text-slate-700">{caption || '—'}</p>
        )}
      </div>
      {editable && (
        <button type="button" onClick={() => onRemove(photo)} aria-label={t('common.delete')} title={t('common.delete')} className="self-start rounded px-2 py-1 text-red-600 hover:bg-red-50">
          ✕
        </button>
      )}
    </li>
  )
}
