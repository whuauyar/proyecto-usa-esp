import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { DocumentPhoto, PhotoStage } from '../../lib/types'
import Modal from '../Modal'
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
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p) => (
            <li key={p.id} className="group relative aspect-square overflow-hidden rounded-lg bg-slate-100">
              <button type="button" className="h-full w-full" onClick={() => onView(p)} aria-label={t('docPhotos.view')}>
                <img src={p.thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
              {editable && (
                <button
                  type="button"
                  onClick={() => remove(p)}
                  aria-label={t('common.delete')}
                  title={t('common.delete')}
                  className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 text-xs text-red-600 shadow"
                >
                  ✕
                </button>
              )}
            </li>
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
