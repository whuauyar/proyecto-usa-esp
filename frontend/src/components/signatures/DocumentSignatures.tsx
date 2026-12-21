import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { DocumentSignature, DocumentSignatures as Signatures, SignerRole } from '../../lib/types'
import { useAuth } from '../../auth/AuthContext'
import SignaturePadModal from './SignaturePad'

const when = (iso: string | null, locale: string) =>
  iso ? new Date(iso).toLocaleString(locale === 'es' ? 'es-US' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }) : ''

/**
 * Firmas en pantalla de un contrato o recibo: el cliente/propietario firma con el dedo en
 * el teléfono; el contratista usa su firma guardada en "Mi cuenta".
 * Con las dos firmas el documento queda firmado (ya no se pueden cambiar).
 */
export default function DocumentSignatures<T>({
  basePath,
  signatures,
  editable,
  clientName,
  onChanged,
  beforeSign,
}: {
  /** p. ej. /contracts/12 */
  basePath: string
  signatures: Signatures | undefined
  editable: boolean
  clientName: string | null
  onChanged: (doc: T) => void
  /** Guarda los cambios pendientes del formulario antes de firmar */
  beforeSign?: () => Promise<unknown>
}) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const [padOpen, setPadOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<T>) {
    setBusy(true)
    setError(null)
    try {
      onChanged(await action())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const sign = (role: SignerRole, image?: string, name?: string | null) =>
    api<T>(`${basePath}/signatures`, { method: 'POST', body: { role, image, name } })

  const remove = (role: SignerRole) => {
    if (!confirm(t('signatures.confirmRemove'))) return
    run(() => api<T>(`${basePath}/signatures/${role}`, { method: 'DELETE' }))
  }

  function Box({ role, value }: { role: SignerRole; value: DocumentSignature | null }) {
    return (
      <div className="flex flex-col rounded-lg border border-slate-200 p-4">
        <h3 className="text-sm font-semibold text-slate-800">{t(`signatures.roles.${role}`)}</h3>
        {value ? (
          <>
            <div className="mt-2 flex h-24 items-center justify-center rounded bg-slate-50">
              {value.image ? <img src={value.image} alt={t(`signatures.roles.${role}`)} className="max-h-20 max-w-full" /> : <span className="text-2xl">✍</span>}
            </div>
            <p className="mt-2 text-sm text-slate-700">{value.name}</p>
            <p className="text-xs text-slate-500">{when(value.signedAt, i18n.resolvedLanguage ?? 'en')}</p>
            {editable && (
              <button type="button" className="mt-2 self-start text-xs text-red-600 hover:underline" disabled={busy} onClick={() => remove(role)}>
                {t('signatures.remove')}
              </button>
            )}
          </>
        ) : editable ? (
          role === 'client' ? (
            <button
              type="button"
              className="btn-primary mt-3 py-3"
              disabled={busy}
              onClick={async () => {
                setError(null)
                try {
                  await beforeSign?.()
                  setPadOpen(true)
                } catch (err) {
                  setError(errorMessage(err))
                }
              }}
            >
              ✍ {t('signatures.signNow')}
            </button>
          ) : user?.hasSignature ? (
            <button
              type="button"
              className="btn-primary mt-3 py-3"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await beforeSign?.()
                  return sign('contractor')
                })
              }
            >
              ✍ {t('signatures.useSaved')}
            </button>
          ) : (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              {t('signatures.noSaved')}{' '}
              <Link to="/account#signature" className="font-medium text-brand underline">
                {t('account.title')}
              </Link>
            </p>
          )
        ) : (
          <p className="mt-3 text-sm text-slate-400">{t('signatures.notSigned')}</p>
        )}
      </div>
    )
  }

  return (
    <section className="card space-y-3 p-5">
      <div>
        <h2 className="font-semibold text-slate-900">✍ {t('signatures.title')}</h2>
        {editable && <p className="mt-1 text-sm text-slate-500">{t('signatures.help')}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Box role="client" value={signatures?.client ?? null} />
        <Box role="contractor" value={signatures?.contractor ?? null} />
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {padOpen && (
        <SignaturePadModal
          title={t('signatures.roles.client')}
          help={t('signatures.clientHelp')}
          defaultName={clientName}
          onClose={() => setPadOpen(false)}
          onSave={async (image, name) => {
            try {
              onChanged(await sign('client', image, name))
              setPadOpen(false)
            } catch (err) {
              throw new Error(errorMessage(err))
            }
          }}
        />
      )}
    </section>
  )
}
