import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Job, JobPhoto } from '../../lib/types'
import Modal from '../Modal'
import PhotoPicker from './PhotoPicker'
import { UploadQueueList, useUploadQueue } from './useUploadQueue'

/**
 * Galería de fotos de una obra: adjuntar o tomar fotos (comprimidas en el navegador, con
 * progreso), insertar en una posición, reordenar (arrastrar o ↑↓), reemplazar, borrar una
 * o varias, pies en/es, portada y visibilidad en el portafolio.
 */
export default function JobPhotoManager({
  job,
  otherJobs,
  onChanged,
}: {
  job: Job
  otherJobs: Job[]
  onChanged: () => Promise<void> | void
}) {
  const { t } = useTranslation()
  const [photos, setPhotos] = useState<JobPhoto[]>(job.photos ?? [])
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [insertAt, setInsertAt] = useState<number | null>(null)
  const [dragId, setDragId] = useState<number | null>(null)
  const [overId, setOverId] = useState<number | null>(null)
  const [editing, setEditing] = useState<JobPhoto | null>(null)
  const [replacing, setReplacing] = useState<JobPhoto | null>(null)
  const queue = useUploadQueue<JobPhoto>()

  useEffect(() => setPhotos(job.photos ?? []), [job.photos])

  async function guard(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function upload(files: File[], position: number | null) {
    await queue.run(files, (_file, index) => ({
      path: `/jobs/${job.id}/photos`,
      field: 'photo',
      fields: position ? { position: String(position + index) } : undefined,
    }))
    setInsertAt(null)
    await onChanged()
  }

  async function saveOrder(ids: number[]) {
    const byId = new Map(photos.map((p) => [p.id, p]))
    setPhotos(ids.map((id, i) => ({ ...byId.get(id)!, position: i + 1 })))
    await guard(async () => {
      const fresh = await api<JobPhoto[]>(`/jobs/${job.id}/photos/reorder`, { method: 'POST', body: { ids } })
      setPhotos(fresh)
    })
  }

  function move(index: number, delta: number) {
    const ids = photos.map((p) => p.id)
    const to = index + delta
    if (to < 0 || to >= ids.length) return
    ;[ids[index], ids[to]] = [ids[to], ids[index]]
    saveOrder(ids)
  }

  function dropOn(targetId: number) {
    if (dragId === null || dragId === targetId) return
    const ids = photos.map((p) => p.id).filter((id) => id !== dragId)
    ids.splice(ids.indexOf(targetId), 0, dragId)
    saveOrder(ids)
  }

  const toggle = (id: number) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  async function deleteOne(photo: JobPhoto) {
    if (!confirm(t('jobs.photos.confirmDelete'))) return
    await guard(async () => {
      await api(`/jobs/${job.id}/photos/${photo.id}`, { method: 'DELETE' })
      await onChanged()
    })
  }

  async function deleteSelected() {
    if (!selected.size || !confirm(t('photos.confirmDeleteMany', { count: selected.size }))) return
    await guard(async () => {
      await api('/photos/delete', { method: 'POST', body: { photoIds: [...selected] } })
      setSelected(new Set())
      await onChanged()
    })
  }

  async function setPublicSelected(isPublic: boolean) {
    await guard(async () => {
      await api('/portfolio/photos/bulk', { method: 'POST', body: { photoIds: [...selected], isPublic } })
      setSelected(new Set())
      await onChanged()
    })
  }

  async function patchPhoto(photo: JobPhoto, body: Record<string, unknown>) {
    await guard(async () => {
      await api(`/jobs/${job.id}/photos/${photo.id}`, { method: 'PATCH', body })
      await onChanged()
    })
  }

  async function setCover(photo: JobPhoto | null) {
    await guard(async () => {
      await api(`/jobs/${job.id}`, { method: 'PATCH', body: { coverPhotoId: photo?.id ?? null } })
      await onChanged()
    })
  }

  async function replace(photo: JobPhoto, files: File[]) {
    setReplacing(null)
    await queue.run(files.slice(0, 1), () => ({ path: `/jobs/${job.id}/photos/${photo.id}/replace`, field: 'photo' }))
    await onChanged()
  }

  const allSelected = photos.length > 0 && selected.size === photos.length

  return (
    <section className="card p-5">
      <div className="mb-3">
        <h2 className="font-semibold text-slate-900">{t('jobs.photos.title')}</h2>
        <p className="text-xs text-slate-500">{t('photos.hint')}</p>
      </div>

      {insertAt === null ? (
        <PhotoPicker onFiles={(files) => upload(files, null)} disabled={queue.busy} />
      ) : (
        <div className="rounded-lg border-2 border-dashed border-brand bg-brand/5 p-3">
          <p className="mb-2 text-sm font-medium text-slate-800">{t('photos.insertingAt', { n: insertAt })}</p>
          <PhotoPicker onFiles={(files) => upload(files, insertAt)} disabled={queue.busy} dropZone={false}>
            <button type="button" className="btn-secondary" onClick={() => setInsertAt(null)}>
              {t('common.cancel')}
            </button>
          </PhotoPicker>
        </div>
      )}
      <UploadQueueList items={queue.items} onCancel={queue.cancel} onClear={queue.clearFinished} />

      {error && <p className="mt-3 whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {photos.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">{t('jobs.photos.empty')}</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2 text-slate-600">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(photos.map((p) => p.id)))}
              />
              {selected.size ? t('photos.selected', { count: selected.size }) : t('photos.selectAll')}
            </label>
            {selected.size > 0 && (
              <>
                <button type="button" className="btn-secondary px-2.5 py-1 text-xs" onClick={() => setPublicSelected(true)}>
                  {t('jobs.photos.makePublic')}
                </button>
                <button type="button" className="btn-secondary px-2.5 py-1 text-xs" onClick={() => setPublicSelected(false)}>
                  {t('jobs.photos.makePrivate')}
                </button>
                <button type="button" className="btn-danger px-2.5 py-1 text-xs" onClick={deleteSelected}>
                  {t('photos.deleteSelected', { count: selected.size })}
                </button>
              </>
            )}
            <span className="ml-auto hidden text-xs text-slate-400 sm:inline">{t('photos.dragHint')}</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo, index) => {
              const isCover = job.coverPhotoId === photo.id
              return (
                <figure
                  key={photo.id}
                  draggable
                  onDragStart={(e) => {
                    setDragId(photo.id)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragEnd={() => {
                    setDragId(null)
                    setOverId(null)
                  }}
                  onDragOver={(e) => {
                    if (dragId === null) return
                    e.preventDefault()
                    setOverId(photo.id)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    dropOn(photo.id)
                    setOverId(null)
                  }}
                  className={`relative overflow-hidden rounded-lg border bg-white ${
                    selected.has(photo.id) ? 'border-brand ring-2 ring-brand/40' : 'border-slate-200'
                  } ${overId === photo.id && dragId !== photo.id ? 'outline outline-2 outline-offset-2 outline-brand' : ''} ${
                    dragId === photo.id ? 'opacity-40' : ''
                  }`}
                >
                  <div className="relative">
                    <a href={photo.url} target="_blank" rel="noreferrer" draggable={false}>
                      <img
                        src={photo.url}
                        alt={photo.caption ?? job.name}
                        loading="lazy"
                        draggable={false}
                        className="aspect-square w-full object-cover"
                      />
                    </a>
                    <label className="absolute left-1.5 top-1.5 rounded bg-white/90 p-1 shadow">
                      <input
                        type="checkbox"
                        checked={selected.has(photo.id)}
                        onChange={() => toggle(photo.id)}
                        aria-label={t('photos.select', { n: index + 1 })}
                      />
                    </label>
                    <span className="absolute right-1.5 top-1.5 rounded bg-slate-900/70 px-1.5 text-[11px] font-semibold text-white">
                      {index + 1}
                    </span>
                    {isCover && (
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-semibold text-amber-950">
                        ★ {t('photos.cover')}
                      </span>
                    )}
                  </div>
                  {(photo.caption || photo.captionEs) && (
                    <p className="truncate px-2 pt-1.5 text-xs text-slate-600" title={photo.caption ?? photo.captionEs ?? ''}>
                      {photo.caption || photo.captionEs}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-1 px-2 pt-1.5">
                    <button
                      type="button"
                      onClick={() => patchPhoto(photo, { isPublic: !photo.isPublic })}
                      title={photo.isPublic ? t('jobs.photos.makePrivate') : t('jobs.photos.makePublic')}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        photo.isPublic ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {photo.isPublic ? t('jobs.photos.public') : t('jobs.photos.private')}
                    </button>
                    <div className="flex">
                      <IconButton label={t('photos.moveUp')} disabled={index === 0} onClick={() => move(index, -1)}>
                        ↑
                      </IconButton>
                      <IconButton label={t('photos.moveDown')} disabled={index === photos.length - 1} onClick={() => move(index, 1)}>
                        ↓
                      </IconButton>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 p-2 text-[11px]">
                    <SmallButton onClick={() => setEditing(photo)}>{t('photos.edit')}</SmallButton>
                    <SmallButton onClick={() => setInsertAt(photo.position)}>{t('photos.insertBefore')}</SmallButton>
                    <SmallButton onClick={() => setReplacing(photo)}>{t('photos.replace')}</SmallButton>
                    <SmallButton onClick={() => setCover(isCover ? null : photo)}>
                      {isCover ? t('photos.removeCover') : t('photos.setCover')}
                    </SmallButton>
                    <SmallButton danger onClick={() => deleteOne(photo)}>
                      {t('common.delete')}
                    </SmallButton>
                  </div>
                  {otherJobs.length > 0 && (
                    <select
                      className="w-full border-t border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600"
                      value=""
                      aria-label={t('jobs.photos.moveTo')}
                      onChange={(e) => e.target.value && patchPhoto(photo, { jobId: Number(e.target.value) })}
                    >
                      <option value="">{t('jobs.photos.moveTo')}</option>
                      {otherJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.name}
                        </option>
                      ))}
                    </select>
                  )}
                </figure>
              )
            })}
          </div>
          <div className="mt-3">
            <button type="button" className="text-sm text-brand hover:underline" onClick={() => setInsertAt(photos.length + 1)}>
              + {t('photos.addAtEnd')}
            </button>
          </div>
        </>
      )}

      {editing && (
        <CaptionModal
          photo={editing}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            await patchPhoto(editing, body)
            setEditing(null)
          }}
        />
      )}
      {replacing && (
        <Modal title={t('photos.replaceTitle')} onClose={() => setReplacing(null)}>
          <div className="space-y-3">
            <img src={replacing.url} alt="" className="mx-auto max-h-48 rounded-lg" />
            <p className="text-sm text-slate-600">{t('photos.replaceHint')}</p>
            <PhotoPicker multiple={false} onFiles={(files) => replace(replacing, files)} />
          </div>
        </Modal>
      )}
    </section>
  )
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="h-7 w-7 rounded text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-30"
    >
      {children}
    </button>
  )
}

function SmallButton({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded border px-1.5 py-0.5 ${
        danger ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  )
}

/** Pie de foto en inglés y en español */
export function CaptionModal({
  photo,
  onClose,
  onSave,
}: {
  photo: JobPhoto
  onClose: () => void
  onSave: (body: { caption: string | null; captionEs: string | null }) => Promise<void>
}) {
  const { t } = useTranslation()
  const [caption, setCaption] = useState(photo.caption ?? '')
  const [captionEs, setCaptionEs] = useState(photo.captionEs ?? '')
  const [saving, setSaving] = useState(false)
  const [translating, setTranslating] = useState<'en' | 'es' | null>(null)
  const [translateError, setTranslateError] = useState<string | null>(null)

  /** Traduce el texto del otro idioma y lo pone en este campo (POST /translate) */
  async function translateInto(target: 'en' | 'es') {
    const source = (target === 'en' ? captionEs : caption).trim()
    if (!source || translating) return
    setTranslating(target)
    setTranslateError(null)
    try {
      const res = await api<{ text: string }>('/translate', { method: 'POST', body: { text: source, target } })
      const text = res.text.trim().slice(0, 300)
      if (target === 'en') setCaption(text)
      else setCaptionEs(text)
    } catch (err) {
      setTranslateError(errorMessage(err))
    } finally {
      setTranslating(null)
    }
  }

  const translateButton = (target: 'en' | 'es') => {
    const source = target === 'en' ? captionEs : caption
    return (
      <button
        type="button"
        data-testid={`caption-translate-${target}`}
        className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-600 hover:border-brand hover:text-brand disabled:opacity-50"
        disabled={!source.trim() || translating !== null}
        title={t(`translate.tooltipTo.${target}`)}
        onClick={() => void translateInto(target)}
      >
        {translating === target ? t('translate.working') : t(target === 'en' ? 'photos.translateFromEs' : 'photos.translateFromEn')}
      </button>
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    await onSave({ caption: caption.trim() || null, captionEs: captionEs.trim() || null })
    setSaving(false)
  }

  return (
    <Modal title={t('photos.editTitle')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <img src={photo.url} alt="" className="mx-auto max-h-48 rounded-lg" />
        <div className="text-sm">
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="caption-en" className="font-medium text-slate-700">{t('photos.captionEn')}</label>
            {translateButton('en')}
          </div>
          <input id="caption-en" className="input" maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </div>
        <div className="text-sm">
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="caption-es" className="font-medium text-slate-700">{t('photos.captionEs')}</label>
            {translateButton('es')}
          </div>
          <input id="caption-es" className="input" maxLength={300} value={captionEs} onChange={(e) => setCaptionEs(e.target.value)} />
        </div>
        {translateError && (
          <p className="text-xs text-red-600" role="alert">
            {translateError}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
