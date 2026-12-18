import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Job, JobPhoto, PortfolioCategory } from '../../lib/types'
import { useAuth } from '../../auth/AuthContext'
import { publicPageUrl } from '../../lib/whatsapp'
import PageHeader from '../../components/PageHeader'
import PhotoPicker from '../../components/photos/PhotoPicker'
import { UploadQueueList, useUploadQueue } from '../../components/photos/useUploadQueue'
import { CaptionModal } from '../../components/photos/JobPhotoManager'

/**
 * Portafolio público: categorías (capítulos del cuaderno) y asignación
 * masiva de fotos a categorías u obras.
 */
export default function PortfolioPage() {
  const { t } = useTranslation()
  const { company } = useAuth()
  const [categories, setCategories] = useState<PortfolioCategory[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadCategories = useCallback(async () => {
    setCategories(await api<PortfolioCategory[]>('/portfolio/categories'))
  }, [])

  useEffect(() => {
    Promise.all([loadCategories(), api<Job[]>('/jobs').then(setJobs)]).catch((err) => setError(errorMessage(err)))
  }, [loadCategories])

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      setError(null)
      await fn()
      if (done) setNotice(done)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('portfolio.title')}
        subtitle={t('portfolio.subtitle')}
        actions={
          company && (
            <a href={publicPageUrl(company.slug)} target="_blank" rel="noreferrer" className="btn-secondary">
              {t('publicLink.open')} ↗
            </a>
          )
        }
      />
      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && (
        <p className="mb-4 flex items-center justify-between rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
          <button type="button" onClick={() => setNotice(null)} aria-label={t('common.close')}>
            ✕
          </button>
        </p>
      )}

      <CategoriesCard categories={categories} reload={loadCategories} run={run} />
      <BulkPhotos categories={categories} jobs={jobs} run={run} />
    </div>
  )
}

type Run = (fn: () => Promise<unknown>, done?: string) => Promise<void>

function CategoriesCard({
  categories,
  reload,
  run,
}: {
  categories: PortfolioCategory[]
  reload: () => Promise<void>
  run: Run
}) {
  const { t } = useTranslation()
  const [nameEs, setNameEs] = useState('')
  const [nameEn, setNameEn] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState({ nameEs: '', nameEn: '' })

  async function add(e: FormEvent) {
    e.preventDefault()
    await run(async () => {
      await api('/portfolio/categories', { method: 'POST', body: { nameEs, nameEn: nameEn || nameEs } })
      setNameEs('')
      setNameEn('')
      await reload()
    })
  }

  const move = (index: number, delta: number) =>
    run(async () => {
      const ids = categories.map((c) => c.id)
      const [id] = ids.splice(index, 1)
      ids.splice(index + delta, 0, id)
      await api('/portfolio/categories/reorder', { method: 'POST', body: { ids } })
      await reload()
    })

  const update = (c: PortfolioCategory, body: Partial<PortfolioCategory>) =>
    run(async () => {
      await api(`/portfolio/categories/${c.id}`, { method: 'PATCH', body })
      setEditing(null)
      await reload()
    })

  const remove = (c: PortfolioCategory) => {
    if (!confirm(t('portfolio.confirmDeleteCategory', { name: c.nameEs }))) return
    run(async () => {
      await api(`/portfolio/categories/${c.id}`, { method: 'DELETE' })
      await reload()
    })
  }

  return (
    <section className="card mb-6 p-5">
      <h2 className="font-semibold text-slate-900">{t('portfolio.categories')}</h2>
      <p className="mt-1 text-sm text-slate-500">{t('portfolio.categoriesHelp')}</p>

      <ul className="mt-4 divide-y divide-slate-100">
        {categories.map((c, i) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
            <div className="flex flex-col">
              <button type="button" className="px-1 text-xs text-slate-500 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('portfolio.moveUp')}>
                ▲
              </button>
              <button
                type="button"
                className="px-1 text-xs text-slate-500 disabled:opacity-30"
                disabled={i === categories.length - 1}
                onClick={() => move(i, 1)}
                aria-label={t('portfolio.moveDown')}
              >
                ▼
              </button>
            </div>
            {editing === c.id ? (
              <form
                className="flex flex-1 flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  update(c, draft)
                }}
              >
                <input className="input max-w-48" value={draft.nameEs} onChange={(e) => setDraft({ ...draft, nameEs: e.target.value })} aria-label="ES" />
                <input className="input max-w-48" value={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} aria-label="EN" />
                <button className="btn-primary">{t('common.save')}</button>
                <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                  {t('common.cancel')}
                </button>
              </form>
            ) : (
              <>
                <div className={`min-w-0 flex-1 ${c.isActive ? '' : 'opacity-50'}`}>
                  <p className="font-medium text-slate-800">
                    {c.nameEs} <span className="text-sm font-normal text-slate-400">/ {c.nameEn}</span>
                  </p>
                </div>
                <label className="flex items-center gap-1.5 text-sm text-slate-600">
                  <input type="checkbox" checked={c.isActive} onChange={(e) => update(c, { isActive: e.target.checked })} />
                  {t('portfolio.visible')}
                </label>
                <button
                  type="button"
                  className="btn-secondary px-3 py-1"
                  onClick={() => {
                    setEditing(c.id)
                    setDraft({ nameEs: c.nameEs, nameEn: c.nameEn })
                  }}
                >
                  {t('common.edit')}
                </button>
                <button type="button" className="btn-secondary px-3 py-1 text-red-600" onClick={() => remove(c)}>
                  {t('common.delete')}
                </button>
              </>
            )}
          </li>
        ))}
        {categories.length === 0 && <li className="py-3 text-sm text-slate-500">{t('portfolio.noCategories')}</li>}
      </ul>

      <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
        <div>
          <label className="label" htmlFor="cat-es">{t('portfolio.nameEs')}</label>
          <input id="cat-es" className="input" required minLength={2} maxLength={80} value={nameEs} onChange={(e) => setNameEs(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="cat-en">{t('portfolio.nameEn')}</label>
          <input id="cat-en" className="input" minLength={2} maxLength={80} value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder={nameEs} />
        </div>
        <button className="btn-primary">+ {t('portfolio.addCategory')}</button>
      </form>
    </section>
  )
}

function BulkPhotos({ categories, jobs, run }: { categories: PortfolioCategory[]; jobs: Job[]; run: Run }) {
  const { t } = useTranslation()
  const [photos, setPhotos] = useState<JobPhoto[]>([])
  const [jobFilter, setJobFilter] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [targetCategory, setTargetCategory] = useState('')
  const [targetJob, setTargetJob] = useState('')
  const [lastClicked, setLastClicked] = useState<number | null>(null)
  const [uploadCategory, setUploadCategory] = useState('')
  const [editing, setEditing] = useState<JobPhoto | null>(null)
  const queue = useUploadQueue<JobPhoto>()

  const load = useCallback(async () => {
    const qs = new URLSearchParams()
    if (jobFilter) qs.set('jobId', jobFilter)
    if (catFilter === 'none') qs.set('uncategorized', '1')
    else if (catFilter) qs.set('categoryId', catFilter)
    setPhotos(await api<JobPhoto[]>(`/portfolio/photos?${qs}`))
    setSelected(new Set())
  }, [jobFilter, catFilter])

  useEffect(() => {
    load().catch(() => {})
  }, [load])

  // Categoría de destino de la subida: la elegida o, si no, la del filtro
  const uploadTarget = uploadCategory || (catFilter && catFilter !== 'none' ? catFilter : '')
  const jobById = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs])
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  function toggle(index: number, shift: boolean) {
    const id = photos[index].id
    setSelected((prev) => {
      const next = new Set(prev)
      if (shift && lastClicked !== null) {
        // Mayús + clic: selecciona el rango
        const [a, b] = [lastClicked, index].sort((x, y) => x - y)
        for (let i = a; i <= b; i++) next.add(photos[i].id)
      } else if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setLastClicked(index)
  }

  const apply = (body: Record<string, unknown>) =>
    run(async () => {
      const res = await api<{ updated: number }>('/portfolio/photos/bulk', {
        method: 'POST',
        body: { photoIds: [...selected], ...body },
      })
      await load()
      return res
    }, t('portfolio.updated', { count: selected.size }))

  /** Sube fotos a la categoría elegida (por defecto, la del filtro), sin obra */
  async function upload(files: File[]) {
    const categoryId = uploadTarget
    if (!categoryId) return
    await queue.run(files, () => ({ path: '/portfolio/photos', field: 'photo', fields: { categoryId } }))
    await load()
  }

  const saveText = (photo: JobPhoto, body: { caption: string | null; captionEs: string | null }) =>
    run(async () => {
      await api(`/portfolio/photos/${photo.id}`, { method: 'PATCH', body })
      setEditing(null)
      await load()
    })

  const removeSelected = () => {
    if (!confirm(t('photos.confirmDeleteMany', { count: selected.size }))) return
    run(async () => {
      await api('/photos/delete', { method: 'POST', body: { photoIds: [...selected] } })
      await load()
    }, t('portfolio.deleted', { count: selected.size }))
  }

  const count = selected.size
  return (
    <section className="card p-5">
      <h2 className="font-semibold text-slate-900">{t('portfolio.assignTitle')}</h2>
      <p className="mt-1 text-sm text-slate-500">{t('portfolio.assignHelp')}</p>

      {/* Subir fotos a una categoría (sin obra) */}
      <div className="mt-4 rounded-lg bg-slate-50 p-3">
        <label className="mb-1 flex flex-wrap items-center gap-2 text-sm text-slate-700">
          <span className="font-medium">{t('photos.uploadTo')}</span>
          <select className="input max-w-64" value={uploadTarget} onChange={(e) => setUploadCategory(e.target.value)}>
            <option value="">{t('photos.chooseCategory')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEs}
              </option>
            ))}
          </select>
        </label>
        <p className="mb-2 text-xs text-slate-500">{t('portfolio.uploadHelp')}</p>
        <PhotoPicker onFiles={upload} disabled={!uploadTarget || queue.busy} />
        <UploadQueueList items={queue.items} onCancel={queue.cancel} onClear={queue.clearFinished} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <select className="input max-w-64" value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} aria-label={t('portfolio.filterJob')}>
          <option value="">{t('portfolio.allJobs')}</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.name}
            </option>
          ))}
        </select>
        <select className="input max-w-56" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label={t('portfolio.filterCategory')}>
          <option value="">{t('portfolio.allCategories')}</option>
          <option value="none">{t('portfolio.uncategorized')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nameEs}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary" onClick={() => setSelected(new Set(photos.map((p) => p.id)))}>
          {t('portfolio.selectAll', { count: photos.length })}
        </button>
        {count > 0 && (
          <button type="button" className="btn-secondary" onClick={() => setSelected(new Set())}>
            {t('portfolio.clearSelection')}
          </button>
        )}
      </div>

      {/* Barra de acciones */}
      <div className={`sticky top-2 z-10 mt-4 rounded-lg border p-3 transition ${count ? 'border-brand bg-white shadow-md' : 'border-slate-200 bg-slate-50'}`}>
        <p className="mb-2 text-sm font-medium text-slate-700">{t('portfolio.selected', { count })}</p>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input max-w-52" value={targetCategory} onChange={(e) => setTargetCategory(e.target.value)} disabled={!count} aria-label={t('portfolio.toCategory')}>
            <option value="">{t('portfolio.toCategory')}</option>
            <option value="none">{t('portfolio.removeCategory')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEs}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary"
            disabled={!count || !targetCategory}
            onClick={() => apply({ categoryId: targetCategory === 'none' ? null : Number(targetCategory) })}
          >
            {t('portfolio.apply')}
          </button>
          <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
          <select className="input max-w-52" value={targetJob} onChange={(e) => setTargetJob(e.target.value)} disabled={!count} aria-label={t('portfolio.toJob')}>
            <option value="">{t('portfolio.toJob')}</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn-primary" disabled={!count || !targetJob} onClick={() => apply({ jobId: Number(targetJob) })}>
            {t('portfolio.move')}
          </button>
          <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
          <button type="button" className="btn-secondary" disabled={!count} onClick={() => apply({ isPublic: true })}>
            {t('portfolio.makePublic')}
          </button>
          <button type="button" className="btn-secondary" disabled={!count} onClick={() => apply({ isPublic: false })}>
            {t('portfolio.makePrivate')}
          </button>
          <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
          <button type="button" className="btn-danger" disabled={!count} onClick={removeSelected}>
            {t('photos.deleteSelected', { count })}
          </button>
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">{t('portfolio.shiftHint')}</p>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {photos.map((p, i) => {
          const isSel = selected.has(p.id)
          const job = p.jobId ? jobById.get(p.jobId) : undefined
          const own = p.categoryId ? catById.get(p.categoryId) : null
          const inherited = !own && job?.categoryId ? catById.get(job.categoryId) : null
          return (
            <div key={p.id} className="relative">
            <button
              type="button"
              onClick={(e) => toggle(i, e.shiftKey)}
              aria-pressed={isSel}
              title={[p.captionEs || p.caption, job?.name].filter(Boolean).join(' · ') || undefined}
              className={`relative overflow-hidden rounded-lg text-left ring-offset-2 transition ${isSel ? 'ring-4 ring-brand' : 'ring-1 ring-slate-200 hover:ring-brand/50'}`}
            >
              <img src={p.url} alt={p.caption ?? ''} loading="lazy" className={`aspect-square w-full object-cover ${p.isPublic ? '' : 'opacity-40'}`} />
              <span className={`absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded border text-xs ${isSel ? 'border-brand bg-brand text-white' : 'border-white bg-white/70'}`}>
                {isSel ? '✓' : ''}
              </span>
              {!p.isPublic && <span className="absolute right-1 top-1 rounded bg-slate-800/80 px-1 text-[10px] text-white">🔒</span>}
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1 py-0.5 text-[10px] text-white">
                {own ? own.nameEs : inherited ? <i>{inherited.nameEs}</i> : '—'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setEditing(p)}
              title={p.captionEs || p.caption || t('portfolio.noText')}
              aria-label={t('portfolio.editText')}
              className={`absolute right-1 bottom-6 rounded px-1.5 py-0.5 text-xs shadow ${p.caption || p.captionEs ? 'bg-brand text-white' : 'bg-white/90 text-slate-700'}`}
            >
              ✎
            </button>
            </div>
          )
        })}
      </div>
      {photos.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{t('portfolio.noPhotos')}</p>}
      {editing && <CaptionModal photo={editing} onClose={() => setEditing(null)} onSave={(body) => saveText(editing, body)} />}
    </section>
  )
}
