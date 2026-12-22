import vine from '@vinejs/vine'
import type { FieldContext } from '@vinejs/vine/types'

export const MAX_NOTIFICATION_EMAILS = 3
/** Formato de correo (la misma regla que frontend/src/lib/email.ts) */
export const EMAIL =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i

/** "a@x.com, b@y.com" → ['a@x.com', 'b@y.com'] (sin vacíos ni repetidos) */
export function splitEmails(value: string | null | undefined): string[] {
  if (!value) return []
  const list = value
    .split(/[,;]/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  return [...new Set(list)]
}

/**
 * Hasta 3 correos separados por coma. Normaliza a "a@x.com, b@y.com".
 * Vacío → null (sin correo de avisos).
 */
const notificationEmailsRule = vine.createRule((value: unknown, _options: undefined, field: FieldContext) => {
  if (typeof value !== 'string') return
  const list = splitEmails(value)
  if (list.length > MAX_NOTIFICATION_EMAILS) {
    field.report('', 'notificationEmailsMax', field, { max: MAX_NOTIFICATION_EMAILS })
    return
  }
  const bad = list.find((e) => !EMAIL.test(e) || e.length > 254)
  if (bad) {
    field.report('', 'notificationEmails', field, { email: bad })
    return
  }
  field.mutate(list.length ? list.join(', ') : null, field)
})

export const notificationEmails = () =>
  vine.string().trim().maxLength(800).use(notificationEmailsRule()).nullable().optional()

/** Zona horaria IANA válida (America/New_York, Europe/Madrid…) */
const timezoneRule = vine.createRule((value: unknown, _options: undefined, field: FieldContext) => {
  if (typeof value !== 'string') return
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
  } catch {
    field.report('', 'timezone', field)
  }
})

export const timezone = () => vine.string().trim().maxLength(64).use(timezoneRule()).optional()
