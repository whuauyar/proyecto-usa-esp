import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import TranslateButton from './TranslateButton'
import { api, errorMessage } from '../lib/api'

export const DOCUMENT_TYPES = ['estimate', 'invoice', 'pre_contract', 'contract'] as const
export const TEXT_KEYS = ['header_note', 'terms', 'payment_terms', 'reminder', 'warranty', 'notes', 'footer'] as const
/** Cláusulas de pre-contratos y contratos (vacío = texto por defecto del modelo) */
export const CLAUSE_KEYS = [
  'scope_intro',
  'payment_terms',
  'timeline_note',
  'responsibilities_client',
  'responsibilities_contractor',
  'termination',
  'legal_notices',
  'signature_note',
  'footer',
] as const
/** Plantillas para enviar presupuestos e invoices por correo y WhatsApp */
export const SEND_KEYS = ['email_subject', 'email_body', 'whatsapp_body'] as const
const keysFor = (type: string) =>
  type === 'pre_contract' || type === 'contract' ? CLAUSE_KEYS : [...TEXT_KEYS, ...SEND_KEYS]
export const CONTENT_LOCALES = ['en', 'es'] as const
export const MAX_LENGTH = 5000

type DocType = (typeof DOCUMENT_TYPES)[number]
type TextKey = (typeof TEXT_KEYS)[number] | (typeof CLAUSE_KEYS)[number] | (typeof SEND_KEYS)[number]
type ClauseDefaults = Record<'pre_contract' | 'contract', Record<ContentLocale, Record<string, string>>>
type ContentLocale = (typeof CONTENT_LOCALES)[number]

interface DocumentText {
  documentType: DocType
  key: TextKey
  locale: ContentLocale
  content: string
}

const id = (type: DocType, key: TextKey, locale: ContentLocale) => `${type}|${key}|${locale}`

/**
 * Editor de los textos de documentos ("Statements") de una empresa.
 * basePath: '/company/document-texts' (company_admin) o
 *           '/admin/companies/:id/document-texts' (superadmin).
 */
export default function DocumentTextsEditor({
  basePath,
  defaultLocale = 'en',
}: {
  basePath: string
  defaultLocale?: ContentLocale
}) {
  const { t } = useTranslation()
  const [values, setValues] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<Record<string, string>>({})
  const [docType, setDocType] = useState<DocType>('invoice')
  const [locale, setLocale] = useState<ContentLocale>(defaultLocale)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [notice, setNotice] = useState(false)
  const [defaults, setDefaults] = useState<ClauseDefaults | null>(null)

  useEffect(() => {
    api<ClauseDefaults>('/contracts/clauses-defaults')
      .then(setDefaults)
      .catch(() => setDefaults(null))
  }, [])

  function apply(rows: DocumentText[]) {
    const map: Record<string, string> = {}
    for (const row of rows) map[id(row.documentType, row.key, row.locale)] = row.content
    setValues(map)
    setSaved(map)
  }

  useEffect(() => {
    setLoading(true)
    api<DocumentText[]>(basePath)
      .then(apply)
      .catch(setError)
      .finally(() => setLoading(false))
  }, [basePath])

  const dirty = useMemo(() => {
    const keys = new Set([...Object.keys(values), ...Object.keys(saved)])
    return [...keys].some((k) => (values[k] ?? '').trim() !== (saved[k] ?? '').trim())
  }, [values, saved])

  async function handleSave() {
    setSaving(true)
    setError(null)
    setNotice(false)
    const texts: DocumentText[] = []
    for (const documentType of DOCUMENT_TYPES)
      for (const key of keysFor(documentType))
        for (const loc of CONTENT_LOCALES)
          texts.push({ documentType, key, locale: loc, content: values[id(documentType, key, loc)] ?? '' })
    try {
      apply(await api<DocumentText[]>(basePath, { method: 'PUT', body: { texts } }))
      setNotice(true)
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-sm text-slate-500">{t('common.loading')}</p>

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
          {DOCUMENT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={docType === type}
              onClick={() => setDocType(type)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${
                docType === type ? 'bg-white text-brand shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(`documentTexts.types.${type}`)}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-slate-600">{t('documentTexts.contentLanguage')}</span>
          <select
            className="input w-auto py-1.5"
            value={locale}
            onChange={(e) => setLocale(e.target.value as ContentLocale)}
          >
            {CONTENT_LOCALES.map((loc) => (
              <option key={loc} value={loc}>
                {t(`language.${loc}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-xs text-slate-500">{t('documentTexts.help')}</p>

      <div className="grid gap-4 lg:grid-cols-2">
        {keysFor(docType).map((key) => {
          const fieldId = id(docType, key, locale)
          const value = values[fieldId] ?? ''
          return (
            <label key={fieldId} className="block">
              <span className="label">{t(`documentTexts.keys.${key}`)}</span>
              <textarea
                className="input min-h-28 resize-y"
                maxLength={MAX_LENGTH}
                value={value}
                placeholder={
                  docType === 'pre_contract' || docType === 'contract'
                    ? defaults?.[docType]?.[locale]?.[key] || t(`documentTexts.placeholders.${key}`)
                    : t(`documentTexts.placeholders.${key}`)
                }
                onChange={(e) => {
                  setNotice(false)
                  setValues((v) => ({ ...v, [fieldId]: e.target.value }))
                }}
              />
              <TranslateButton
                className="mt-1"
                value={value}
                onChange={(text) => {
                  setNotice(false)
                  setValues((v) => ({ ...v, [fieldId]: text.slice(0, MAX_LENGTH) }))
                }}
              />
              <span className="mt-1 flex justify-between gap-2 text-[11px] text-slate-400">
                <span>{(SEND_KEYS as readonly string[]).includes(key) ? t('sending.variables') : ''}</span>
                <span className="shrink-0">
                  {value.length} / {MAX_LENGTH}
                </span>
              </span>
            </label>
          )
        })}
      </div>

      {error != null && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage(error)}
        </div>
      )}
      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        {notice && <span className="text-sm text-emerald-700">{t('documentTexts.saved')}</span>}
        {dirty && !notice && <span className="text-sm text-amber-700">{t('documentTexts.unsaved')}</span>}
        <button type="button" className="btn-primary" onClick={handleSave} disabled={saving || !dirty}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </div>
  )
}
