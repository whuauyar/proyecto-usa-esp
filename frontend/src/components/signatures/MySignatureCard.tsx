import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import SignaturePadModal from './SignaturePad'

/** "Mi cuenta" → firma del contratista: se dibuja una vez y se usa al firmar contratos y recibos */
export default function MySignatureCard() {
  const { t } = useTranslation()
  const { refresh } = useAuth()
  const [image, setImage] = useState<string | null | undefined>(undefined)
  const [drawing, setDrawing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  // Desde el aviso "sin firma guardada" se llega con #signature: baja hasta aquí
  useEffect(() => {
    if (image !== undefined && window.location.hash === '#signature') {
      document.getElementById('signature')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [image])

  useEffect(() => {
    api<{ image: string | null }>('/account/signature')
      .then((d) => setImage(d.image))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  async function remove() {
    if (!confirm(t('signatures.confirmRemoveMine'))) return
    setError(null)
    setDone(null)
    try {
      await api('/account/signature', { method: 'DELETE' })
      setImage(null)
      await refresh()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <section id="signature" className="card space-y-4 p-5">
      <div>
        <h2 className="font-semibold text-slate-900">✍ {t('signatures.mine')}</h2>
        <p className="mt-1 text-sm text-slate-500">{t('signatures.mineHelp')}</p>
      </div>
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {done && (
        <div role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          {done}
        </div>
      )}
      <div className="flex h-28 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
        {image === undefined ? (
          <span className="text-sm text-slate-400">{t('common.loading')}</span>
        ) : image ? (
          <img src={image} alt={t('signatures.mine')} className="max-h-24 max-w-full" />
        ) : (
          <span className="text-sm text-slate-400">{t('signatures.noneSaved')}</span>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {image && (
          <button type="button" className="btn-danger" onClick={remove}>
            {t('common.delete')}
          </button>
        )}
        <button type="button" className="btn-primary" onClick={() => setDrawing(true)} disabled={image === undefined}>
          {image ? t('signatures.redraw') : t('signatures.draw')}
        </button>
      </div>
      {drawing && (
        <SignaturePadModal
          title={t('signatures.mine')}
          withName={false}
          onClose={() => setDrawing(false)}
          onSave={async (dataUrl) => {
            try {
              const saved = await api<{ image: string }>('/account/signature', { method: 'PUT', body: { image: dataUrl } })
              setImage(saved.image)
              setDrawing(false)
              setDone(t('signatures.savedMine'))
              await refresh()
            } catch (err) {
              throw new Error(errorMessage(err))
            }
          }}
        />
      )}
    </section>
  )
}
