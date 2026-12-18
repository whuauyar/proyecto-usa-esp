import { createHash, randomInt } from 'node:crypto'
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
  input: { password?: string; generate?: boolean },
  options: { temporary?: boolean } = {}
) {
  const generated = input.generate ? generatePassword() : null
  const password = generated ?? input.password
  if (!password) throw fieldError('password', 'required')
  if (!generated) assertPasswordAllowed(password, user.email)
  user.password = password
  // Clave temporal: el usuario elige la definitiva al entrar
  user.mustChangePassword = options.temporary ?? false
  await user.save()
  await revokeTokens(user)
  await db.from('password_reset_tokens').where('user_id', user.id).delete()
  return generated
}

/* ----------------------------- Recuperar contraseña ----------------------------- */
/*
 * "Olvidé mi contraseña" envía por correo una CLAVE TEMPORAL (no un enlace):
 * - Se guarda solo su hash SHA-256, caduca en RESET_TTL_MINUTES y sirve una vez.
 * - La contraseña actual sigue funcionando hasta que alguien use la temporal, así
 *   que pedirla para el correo de otro no le bloquea la cuenta.
 * - Al entrar con la temporal, pasa a ser la contraseña con must_change_password:
 *   la aplicación obliga a elegir la definitiva antes de seguir.
 * - También se puede canjear directamente en /reset-password (temporal + nueva).
 */

export const RESET_TTL_MINUTES = 60
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** Clave temporal fácil de copiar: 12 letras y números sin caracteres que se confunden */
export function generateTemporaryPassword(length = 12) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)]
  return out
}

/** Crea la clave temporal (borra las anteriores del usuario) y la devuelve en claro */
export async function createResetToken(user: User) {
  const token = generateTemporaryPassword()
  await db.from('password_reset_tokens').where('user_id', user.id).delete()
  await db.table('password_reset_tokens').insert({
    user_id: user.id,
    token_hash: hashToken(token),
    expires_at: DateTime.now().plus({ minutes: RESET_TTL_MINUTES }).toJSDate(),
    created_at: new Date(),
  })
  return token
}

/** Busca una clave temporal válida (no usada ni caducada); devuelve el id del usuario o null */
export async function findValidResetToken(token: string, userId?: number) {
  const clean = token?.trim()
  if (!clean || clean.length > 200) return null
  const query = db
    .from('password_reset_tokens')
    .where('token_hash', hashToken(clean))
    .whereNull('used_at')
    .where('expires_at', '>', new Date())
  if (userId !== undefined) query.where('user_id', userId)
  const row = await query.first()
  return row ? { id: row.id as number, userId: row.user_id as number } : null
}

/**
 * Login con la clave temporal: si es válida para ese usuario, pasa a ser su contraseña
 * (con cambio obligatorio), se borra y se cierran sus otras sesiones. Devuelve true si entró.
 */
export async function loginWithTemporaryPassword(user: User, candidate: string) {
  if (!user.isActive) return false
  const found = await findValidResetToken(candidate, user.id)
  if (!found) return false
  // Primero se gasta la clave (un solo uso aunque lleguen dos logins a la vez)
  const used = await db
    .from('password_reset_tokens')
    .where('id', found.id)
    .whereNull('used_at')
    .update({ used_at: new Date() })
  if (!Number(used)) return false
  user.password = candidate.trim()
  user.mustChangePassword = true
  await user.save()
  await db.from('password_reset_tokens').where('user_id', user.id).delete()
  await revokeTokens(user)
  return true
}
