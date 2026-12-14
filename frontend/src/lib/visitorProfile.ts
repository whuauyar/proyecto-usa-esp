/**
 * Datos del visitante recordados en este dispositivo (localStorage, global para todas las empresas):
 * lo que escribió la última vez en "Pide tu cotización", el panel de mensajes o "Calificar este trabajo".
 * Solo se guarda tras un envío correcto y si dejó marcada la casilla "Recordar mis datos".
 * Nunca se envía a ningún servidor por sí solo.
 */
export interface VisitorProfile {
  name: string
  email: string
  phone: string
}

const KEY = 'visitor_profile'
const EMPTY: VisitorProfile = { name: '', email: '', phone: '' }

export function loadVisitorProfile(): VisitorProfile {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const p = JSON.parse(raw) as Partial<VisitorProfile>
    const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 254) : '')
    return { name: str(p.name), email: str(p.email), phone: str(p.phone) }
  } catch {
    return EMPTY
  }
}

export const hasVisitorProfile = () => {
  const p = loadVisitorProfile()
  return Boolean(p.name || p.email || p.phone)
}

/** Guarda (fusionando) los campos no vacíos; con remember=false borra lo recordado */
export function rememberVisitor(data: Partial<VisitorProfile>, remember: boolean) {
  try {
    if (!remember) {
      localStorage.removeItem(KEY)
      return
    }
    const current = loadVisitorProfile()
    const next = { ...current }
    for (const k of ['name', 'email', 'phone'] as const) {
      const v = data[k]?.trim()
      if (v) next[k] = v
    }
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* almacenamiento bloqueado: no se recuerda nada */
  }
}

export function forgetVisitor() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nada que borrar */
  }
}
