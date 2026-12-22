import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, errorMessage } from '../../lib/api'
import { isEmail } from '../../lib/email'
import type { PublicCompany } from '../../lib/types'
import CompanyLogo from '../../components/CompanyLogo'
import WhatsAppIcon from '../../components/WhatsAppIcon'
import InterestSelect, { type Service, useServiceLabel } from './InterestSelect'
import RememberMe from './RememberMe'
import { forgetVisitor, hasVisitorProfile, loadVisitorProfile, rememberVisitor } from '../../lib/visitorProfile'

/**
 * Panel de mensajes de la página pública (abajo a la derecha, bajo el botón de WhatsApp).
 *
 * Hoy deja un mensaje con el mismo endpoint que "Pide tu cotización" (source: chat_widget).
 * Está pensado como un chat: la conversación es una lista de burbujas (`ChatMessage`) y el
 * formulario es solo el "compositor" actual. El futuro chatbot del rubro podrá añadir sus
 * respuestas a esa lista y cambiar el compositor por una caja de texto, sin rehacer el panel.
 */
export type ChatMessage = { id: string; from: 'company' | 'visitor'; text: ReactNode }
type PanelState = 'closed' | 'open' | 'minimized'
type Draft = { name: string; email: string; phone: string; interest: Service; subject: string; message: string; website: string }

const EMPTY: Draft = { name: '', email: '', phone: '', interest: '', subject: '', message: '', website: '' }
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]'

/** sessionStorage tolerante (modo privado o almacenamiento bloqueado) */
function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key)
      return raw ? { ...initial, ...JSON.parse(raw) } : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* sin almacenamiento: el estado solo vive en memoria */
    }
  }, [key, value])
  return [value, setValue] as const
}

export default function ChatWidget({ company, whatsapp }: { company: PublicCompany; whatsapp: string | null }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage === 'es' ? 'es' : 'en'
  const serviceLabel = useServiceLabel()
  const [ui, setUi] = useSessionState<{ state: PanelState; sentName: string | null }>(`chat:${company.slug}:ui`, {
    state: 'closed',
    sentName: null,
  })
  const [draft, setDraft] = useSessionState<Draft>(`chat:${company.slug}:draft`, EMPTY)
  const [remember, setRemember] = useState(true)
  const [remembered, setRemembered] = useState(hasVisitorProfile)
  // Precarga nombre, correo y teléfono recordados en este dispositivo (sin pisar lo ya escrito)
  useEffect(() => {
    const p = loadVisitorProfile()
    setDraft((d) => ({ ...d, name: d.name || p.name, email: d.email || p.email, phone: d.phone || p.phone }))
  }, [setDraft, ui.sentName])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const panel = useRef<HTMLDivElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const firstField = useRef<HTMLInputElement>(null)

  const open = ui.state === 'open'
  const setState = useCallback((state: PanelState) => setUi((u) => ({ ...u, state })), [setUi])
  const close = useCallback(() => {
    setState('closed')
    requestAnimationFrame(() => launcher.current?.focus())
  }, [setState])

  // Al abrir, el foco entra al panel
  useEffect(() => {
    if (!open) return
    const id = requestAnimationFrame(() => {
      ;(firstField.current ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus()
    })
    return () => cancelAnimationFrame(id)
  }, [open, ui.sentName])

  // Foco atrapado dentro del panel abierto y Esc para cerrar
  function onKeyDown(e: ReactKeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !panel.current) return
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!isEmail(draft.email)) {
      setFieldErrors({ email: t('validation.email') })
      return
    }
    setSending(true)
    setFieldErrors({})
    try {
      await api(`/public/companies/${company.slug}/contact`, {
        method: 'POST',
        body: {
          name: draft.name,
          email: draft.email,
          phone: draft.phone || null,
          interest: serviceLabel(draft.interest),
          subject: draft.subject,
          message: draft.message,
          website: draft.website,
          source: 'chat_widget',
          locale: lang,
        },
      })
      setUi((u) => ({ ...u, sentName: draft.name.trim() }))
      rememberVisitor(draft, remember)
      setRemembered(remember)
      setDraft(EMPTY) // solo se borra lo escrito si el envío salió bien
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setFieldErrors(err.fieldErrors)
      else setError(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  const greeting = company.chatGreeting?.[lang] || t('chat.greeting')
  const messages: ChatMessage[] = [{ id: 'greeting', from: 'company', text: greeting }]
  if (ui.sentName) {
    messages.push({
      id: 'thanks',
      from: 'company',
      text: (
        <>
          {t('chat.thanks', { name: ui.sentName })}
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-1.5 font-semibold text-[#128C7E] hover:underline">
              <WhatsAppIcon className="h-4 w-4" /> {t('chat.alsoWhatsapp')}
            </a>
          )}
        </>
      ),
    })
  }

  const set = (key: keyof Draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value }))
  const panelId = `chat-panel-${company.slug}`

  return (
    <>
      {/* Botones flotantes: WhatsApp arriba, mensajes debajo */}
      <div className={`fixed bottom-5 right-5 z-30 flex flex-col items-center gap-3 ${open ? 'max-sm:hidden' : ''}`}>
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            aria-label={t('public.whatsappButton')}
            title={t('public.whatsappButton')}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-105"
          >
            <WhatsAppIcon className="h-8 w-8" />
          </a>
        )}
        <button
          ref={launcher}
          type="button"
          aria-label={open ? t('chat.close') : t('chat.open')}
          title={t('chat.open')}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => (open ? close() : setState('open'))}
          className="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl ring-4 ring-white/60 transition hover:scale-105"
          style={{ background: 'var(--brand-primary)' }}
        >
          {open ? <CloseIcon className="h-6 w-6" /> : <MessageIcon className="h-7 w-7" />}
        </button>
      </div>

      {ui.state === 'minimized' && (
        <button
          type="button"
          onClick={() => setState('open')}
          aria-label={t('chat.restore')}
          className="fixed bottom-5 right-24 z-30 flex max-w-[60vw] items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-sm font-medium text-slate-800 shadow-xl ring-1 ring-slate-200 hover:bg-slate-50"
        >
          <CompanyLogo company={company} size={32} background={company.hero?.logoBackground ?? 'white'} className="rounded-full" />
          <span className="truncate">{t('chat.minimizedLabel')}</span>
        </button>
      )}

      {open && (
        <div
          id={panelId}
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${panelId}-title`}
          onKeyDown={onKeyDown}
          className="fixed inset-x-2 bottom-2 top-12 z-40 flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 motion-safe:animate-[chat-in_.18s_ease-out] sm:inset-x-auto sm:bottom-24 sm:right-5 sm:top-auto sm:h-[min(600px,calc(100vh-8rem))] sm:w-[360px]"
        >
          {/* Cabecera con la marca */}
          <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: 'var(--brand-primary)' }}>
            <CompanyLogo company={company} size={40} background={company.hero?.logoBackground ?? 'white'} className="shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <p id={`${panelId}-title`} className="truncate font-semibold leading-tight">
                {company.name}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-white/80">
                <span className="h-2 w-2 rounded-full bg-amber-300" aria-hidden="true" /> {t('chat.offline')}
              </p>
            </div>
            <button type="button" onClick={() => setState('minimized')} aria-label={t('chat.minimize')} title={t('chat.minimize')} className="rounded-md p-1.5 hover:bg-white/15">
              <MinusIcon className="h-5 w-5" />
            </button>
            <button type="button" onClick={close} aria-label={t('chat.close')} title={t('chat.close')} className="rounded-md p-1.5 hover:bg-white/15">
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          {/* Conversación */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4" aria-live="polite">
            {messages.map((m) => (
              <Bubble key={m.id} from={m.from}>
                {m.text}
              </Bubble>
            ))}

            {/* Compositor: hoy un formulario; mañana, la caja de texto del chatbot */}
            {!ui.sentName ? (
              <form onSubmit={submit} id="chat-form" name="chat" autoComplete="on" className="space-y-2.5 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200" aria-label={t('chat.formLabel')}>
                <ChatField label={t('public.form.name')} required error={fieldErrors.name}>
                  <input ref={firstField} id="chat-name" name="name" type="text" className="input" required minLength={2} maxLength={150} autoComplete="name" value={draft.name} onChange={set('name')} />
                </ChatField>
                <ChatField label={t('public.form.email')} required error={fieldErrors.email}>
                  <input id="chat-email" name="email" className="input" type="email" required maxLength={254} autoComplete="email" value={draft.email} onChange={set('email')} />
                </ChatField>
                <ChatField label={`${t('public.form.phone')} (${t('common.optional')})`} error={fieldErrors.phone}>
                  <input id="chat-phone" name="phone" className="input" type="tel" maxLength={30} autoComplete="tel" value={draft.phone} onChange={set('phone')} />
                </ChatField>
                <ChatField label={`${t('public.form.interest')} (${t('common.optional')})`} error={fieldErrors.interest}>
                  <InterestSelect value={draft.interest} onChange={(interest) => setDraft((d) => ({ ...d, interest }))} />
                </ChatField>
                <ChatField label={t('chat.subject')} required error={fieldErrors.subject}>
                  <input className="input" required minLength={2} maxLength={200} value={draft.subject} onChange={set('subject')} />
                </ChatField>
                <ChatField label={t('public.form.message')} required error={fieldErrors.message}>
                  <textarea className="input" rows={3} required minLength={5} maxLength={3000} value={draft.message} onChange={set('message')} />
                </ChatField>
                {/* Campo trampa para bots (igual que en "Pide tu cotización") */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <label>
                    Website
                    <input type="text" tabIndex={-1} autoComplete="off" value={draft.website} onChange={set('website')} />
                  </label>
                </div>
                <RememberMe
                  id="chat-remember"
                  remember={remember}
                  onRememberChange={setRemember}
                  showForget={remembered}
                  onForget={() => {
                    forgetVisitor()
                    setRemembered(false)
                    setDraft((d) => ({ ...d, name: '', email: '', phone: '' }))
                  }}
                />
                {error && <p className="rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{error}</p>}
                <button type="submit" disabled={sending} className="w-full rounded-lg px-4 py-2.5 font-semibold text-white shadow hover:brightness-110 disabled:opacity-60" style={{ background: 'var(--brand-primary)' }}>
                  {sending ? t('public.form.sending') : t('chat.send')}
                </button>
              </form>
            ) : (
              <div className="text-center">
                <button type="button" className="text-sm font-medium text-slate-600 underline-offset-2 hover:underline" onClick={() => setUi((u) => ({ ...u, sentName: null }))}>
                  {t('chat.another')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function Bubble({ from, children }: { from: ChatMessage['from']; children: ReactNode }) {
  return (
    <div className={`flex ${from === 'visitor' ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
          from === 'visitor' ? 'rounded-br-md text-white' : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200'
        }`}
        style={from === 'visitor' ? { background: 'var(--brand-primary)' } : undefined}
      >
        {children}
      </div>
    </div>
  )
}

function ChatField({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-0.5 block text-xs font-medium text-slate-600">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      {children}
      {error && <span className="mt-0.5 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

const MessageIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z" />
    <path d="M8.5 10.5h7M8.5 13.5h4.5" />
  </svg>
)
const CloseIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)
const MinusIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M6 12h12" />
  </svg>
)
