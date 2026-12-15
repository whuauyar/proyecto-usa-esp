import { createHash, randomBytes, randomInt } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import { errors as vineErrors } from '@vinejs/vine'
import { DateTime } from 'luxon'
import type User from '#models/user'

/** Política de contraseñas: mínimo 10 caracteres y distinta del correo */
export const PASSWORD_MIN = 10
export const PASSWORD_MAX = 128

/** Error de validación con la misma forma que los de VineJS (el handler lo traduce) */
export function fieldError(field: string, rule: string, meta: Record<string, unknown> = {}) {
  return new vineErrors.E_VALIDATION_ERROR([{ field, rule, message: rule, meta }])
}

/** Comprueba la política que el validador no puede ver (el correo del usuario) */
export function assertPasswordAllowed(password: string, email: string, field = 'password') {
  const p = password.trim().toLowerCase()
  const e = email.trim().toLowerCase()
  if (p === e || p === e.split('@')[0]) throw fieldError(field, 'passwordSameAsEmail')
}

/** Contraseña aleatoria legible (sin caracteres que se confunden), 16 caracteres */
export function generatePassword(length = 16) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%*?'
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)]
  return out
}

/**
 * Cierra las sesiones (access tokens) del usuario, salvo la indicada.
 * Se usa al cambiar el correo o la contraseña.
 */
export async function revokeTokens(user: User, exceptIdentifier?: string | number | BigInt) {
  const query = db.from('auth_access_tokens').where('tokenable_id', user.id)
  if (exceptIdentifier !== undefined) query.whereNot('id', String(exceptIdentifier))
  return query.delete()
}

/**
 * Cambia la contraseña (escrita o generada) y cierra todas las sesiones del usuario.
 * Devuelve la contraseña generada, si se pidió generarla, para mostrarla una sola vez.
 */
export async function setUserPassword(
  user: User,
  input: { password?: string; generate?: boolean }
) {
  const generated = input.generate ? generatePassword() : null
  const password = generated ?? input.password
  if (!password) throw fieldError('password', 'required')
  if (!generated) assertPasswordAllowed(password, user.email)
  user.password = password
  await user.save()
  await revokeTokens(user)
  await db.from('password_reset_tokens').where('user_id', user.id).delete()
  return generated
}

/* ----------------------------- Recuperar contraseña ----------------------------- */

export const RESET_TTL_MINUTES = 60
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** Crea un token de un solo uso (borra los anteriores del usuario) y devuelve el token en claro */
export async function createResetToken(user: User) {
  const token = randomBytes(32).toString('base64url')
  await db.from('password_reset_tokens').where('user_id', user.id).delete()
  await db.table('password_reset_tokens').insert({
    user_id: user.id,
    token_hash: hashToken(token),
    expires_at: DateTime.now().plus({ minutes: RESET_TTL_MINUTES }).toJSDate(),
    created_at: new Date(),
  })
  return token
}

/** Busca un token válido (no usado ni caducado); devuelve el id del usuario o null */
export async function findValidResetToken(token: string) {
  if (!token || token.length > 200) return null
  const row = await db
    .from('password_reset_tokens')
    .where('token_hash', hashToken(token))
    .whereNull('used_at')
    .where('expires_at', '>', new Date())
    .first()
  return row ? { id: row.id as number, userId: row.user_id as number } : null
}
