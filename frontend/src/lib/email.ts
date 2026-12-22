/**
 * Formato de correo: nombre@dominio.ext, sin espacios, acentos ni puntos seguidos.
 * Es la misma regla que aplica el backend (validators/rules/notification.ts).
 */
const EMAIL =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i

export const MAX_RECIPIENTS = 10

export const isEmail = (value: string) => value.trim().length <= 254 && EMAIL.test(value.trim())

export type EmailListProblem = { kind: 'required' } | { kind: 'max'; max: number } | { kind: 'invalid'; email: string }

/** Revisa "a@x.com, b@y.com" (coma o punto y coma). null = todo correcto */
export function checkEmailList(value: string, { required = false } = {}): EmailListProblem | null {
  const list = [
    ...new Set(
      value
        .split(/[,;]/)
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    ),
  ]
  if (!list.length) return required ? { kind: 'required' } : null
  if (list.length > MAX_RECIPIENTS) return { kind: 'max', max: MAX_RECIPIENTS }
  const bad = list.find((e) => !isEmail(e))
  return bad ? { kind: 'invalid', email: bad } : null
}
