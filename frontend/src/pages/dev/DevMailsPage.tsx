import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from '../../lib/api'

type DevMail = {
  id: string
  date: string | null
  subject: string
  from: string | null
  to: string[]
  replyTo: string | null
  hasHtml: boolean
  text: string | null
}

/**
 * Solo desarrollo: bandeja con los correos que el backend guardó en backend/tmp/mails
 * (MAIL_MAILER=file). Muestra exactamente lo que le llegaría a la empresa.
 */
export default function DevMailsPage() {
  const [mails, setMails] = useState<DevMail[]>([])
  const [selected, setSelected] = useState<DevMail | null>(null)
  const [html, setHtml] = useState<string | null>(null)
  const [view, setView] = useState<'html' | 'text'>('html')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const list = await api<DevMail[]>('/dev/mails')
      setMails(list)
      setError(null)
      setSelected((s) => (s && list.some((m) => m.id === s.id) ? s : (list[0] ?? null)))
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setHtml(null)
    if (!selected?.hasHtml) return
    fetch(`/api/dev/mails/${encodeURIComponent(selected.id)}`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then(setHtml)
      .catch(() => setHtml(null))
  }, [selected])

  const fmt = (d: string | null) => (d ? new Date(d).toLocaleString() : '—')

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <h1 className="text-xl font-semibold text-slate-900">📬 Correos generados (solo desarrollo)</h1>
            <p className="text-sm text-slate-500">
              Con <code>MAIL_MAILER=file</code> no se envía nada: cada correo queda en <code>backend/tmp/mails</code> y se ve aquí tal
              como llegaría.
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={load}>
            ↻ Actualizar
          </button>
        </header>
        {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {mails.length === 0 && !error ? (
          <div className="card p-8 text-center text-slate-500">Todavía no hay correos.</div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <ul className="card max-h-[75vh] divide-y divide-slate-100 overflow-y-auto">
              {mails.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(m)}
                    className={`block w-full px-3 py-2.5 text-left hover:bg-slate-50 ${selected?.id === m.id ? 'bg-brand/10' : ''}`}
                  >
                    <p className="truncate text-sm font-medium text-slate-900">{m.subject || '(sin asunto)'}</p>
                    <p className="truncate text-xs text-slate-500">→ {m.to.join(', ')}</p>
                    <p className="text-xs text-slate-400">{fmt(m.date)}</p>
                  </button>
                </li>
              ))}
            </ul>
            {selected && (
              <section className="card overflow-hidden">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-b border-slate-200 p-4 text-sm">
                  <dt className="text-slate-500">Asunto</dt>
                  <dd className="font-semibold">{selected.subject}</dd>
                  <dt className="text-slate-500">De</dt>
                  <dd>{selected.from}</dd>
                  <dt className="text-slate-500">Para</dt>
                  <dd>{selected.to.join(', ')}</dd>
                  <dt className="text-slate-500">Responder a</dt>
                  <dd>{selected.replyTo ?? '—'}</dd>
                  <dt className="text-slate-500">Fecha</dt>
                  <dd>{fmt(selected.date)}</dd>
                </dl>
                <div className="flex gap-1 border-b border-slate-200 px-4 py-2 text-sm">
                  {(['html', 'text'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      className={`rounded-full px-3 py-1 ${view === v ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                    >
                      {v === 'html' ? 'HTML' : 'Texto plano'}
                    </button>
                  ))}
                </div>
                {view === 'html' && html ? (
                  <iframe title={selected.subject} srcDoc={html} sandbox="" className="h-[65vh] w-full bg-white" />
                ) : (
                  <pre className="max-h-[65vh] overflow-auto whitespace-pre-wrap p-4 text-sm text-slate-700">{selected.text ?? '—'}</pre>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
