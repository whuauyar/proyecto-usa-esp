import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'qrcode'
import type { Company } from '../lib/types'
import { publicPageUrl } from '../lib/whatsapp'

/** Link público de la empresa con copiar, abrir y QR descargable */
export default function PublicLinkCard({ company }: { company: Company }) {
  const { t } = useTranslation()
  const url = publicPageUrl(company.slug)
  const [qr, setQr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    QRCode.toDataURL(url, {
      width: 1024,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQr)
      .catch(() => setQr(null))
  }, [url])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Navegadores sin permiso de portapapeles: se selecciona el texto
      const input = document.getElementById('public-link') as HTMLInputElement | null
      input?.select()
      document.execCommand?.('copy')
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="card p-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900">🌐 {t('publicLink.title')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('publicLink.desc')}</p>
          <input
            id="public-link"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            className="input mt-3 font-mono text-sm"
            aria-label={t('publicLink.title')}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={copy}>
              {copied ? `✓ ${t('publicLink.copied')}` : t('publicLink.copy')}
            </button>
            <a href={url} target="_blank" rel="noreferrer" className="btn-secondary">
              {t('publicLink.open')} ↗
            </a>
            {qr && (
              <a href={qr} download={`qr-${company.slug}.png`} className="btn-secondary">
                ⬇ {t('publicLink.qr')}
              </a>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-400">{t('publicLink.photos')}</p>
        </div>
        {qr && (
          <figure className="shrink-0 self-center text-center">
            <img src={qr} alt={`QR ${url}`} width={128} height={128} className="h-32 w-32 rounded-lg border border-slate-200" />
            <figcaption className="mt-1 text-xs text-slate-400">{t('publicLink.qrHint')}</figcaption>
          </figure>
        )}
      </div>
    </section>
  )
}
