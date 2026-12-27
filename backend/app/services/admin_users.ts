import type { HttpContext } from '@adonisjs/core/http'
import User, { type Role } from '#models/user'
import AppError from '#exceptions/app_error'
import UserTransformer from '#transformers/user_transformer'
import {
  createAdminValidator,
  setPasswordValidator,
  updateAdminValidator,
} from '#validators/account'
import {
  assertPasswordAllowed,
  fieldError,
  generatePassword,
  revokeTokens,
  setUserPassword,
} from '#services/account_service'
import { requestLocale, t } from '#i18n/index'
import logger from '@adonisjs/core/services/logger'
import { assertCanSendMail, sendAccountMail } from '#services/company_mailer'
import PasswordResetMail from '#mails/password_reset_mail'

/** Envía la contraseña temporal al usuario; si el correo falla, no rompe la petición */
async function sendTemporaryPassword(user: User, password: string) {
  try {
    await sendAccountMail(user, new PasswordResetMail(user, password, 'admin'))
    return true
  } catch (error: any) {
    logger.error(
      { userId: user.id, err: String(error?.message ?? error) },
      'No se pudo enviar la contraseña temporal por correo'
    )
    return false
  }
}

/**
 * Lógica común para que el superadmin gestione cuentas: los admins de una empresa
 * o los otros superadmins. `scope` limita siempre la consulta (empresa o rol).
 *
 * Reglas:
 * - Al cambiar el correo o la contraseña se cierran las sesiones de ese usuario.
 * - El superadmin no puede desactivarse ni eliminarse a sí mismo.
 * - Siempre queda al menos un superadmin activo.
 */
export type AdminScope = { role: Role; companyId: number | null }

function scoped(scope: AdminScope) {
  const query = User.query().where('role', scope.role)
  return scope.companyId === null
    ? query.whereNull('company_id')
    : query.where('company_id', scope.companyId)
}

export async function findScopedUser(scope: AdminScope, id: number) {
  return scoped(scope).where('id', id).firstOrFail()
}

async function assertKeepsActiveSuperadmin(user: User, ctx: HttpContext) {
  if (user.role !== 'superadmin') return
  if (ctx.auth.user?.id === user.id) throw new AppError('E_CANNOT_CHANGE_SELF', 400)
  const others = await User.query()
    .where('role', 'superadmin')
    .where('is_active', true)
    .whereNot('id', user.id)
    .count('* as total')
  if (Number(others[0].$extras.total) === 0) throw new AppError('E_LAST_SUPERADMIN', 400)
}

export async function listUsers(scope: AdminScope, ctx: HttpContext) {
  const users = await scoped(scope).orderBy('full_name', 'asc')
  return ctx.serialize(UserTransformer.transform(users))
}

/** Alta → { data: { user, generatedPassword } }; la contraseña generada se muestra una sola vez */
export async function createUser(scope: AdminScope, defaultLocale: 'es' | 'en', ctx: HttpContext) {
  const {
    generatePassword: generate,
    password,
    sendEmail,
    ...payload
  } = await ctx.request.validateUsing(createAdminValidator, { meta: {} })
  if (sendEmail) await assertCanSendMail(scope.companyId)
  const generated = generate ? generatePassword() : null
  const finalPassword = generated ?? password
  if (!finalPassword) throw fieldError('password', 'required')
  if (!generated) assertPasswordAllowed(finalPassword, payload.email)
  const user = await User.create({
    ...payload,
    password: finalPassword,
    // La puso el superadmin: es temporal, el usuario elige la suya al entrar
    mustChangePassword: true,
    locale: payload.locale ?? defaultLocale,
    isActive: payload.isActive ?? true,
    role: scope.role,
    companyId: scope.companyId,
  })
  await user.refresh()
  const emailSent = sendEmail ? await sendTemporaryPassword(user, finalPassword) : false
  ctx.response.status(201)
  return ctx.serialize({
    user: UserTransformer.transform(user),
    generatedPassword: generated,
    emailSent,
  })
}

export async function updateUser(scope: AdminScope, id: number, ctx: HttpContext) {
  const user = await findScopedUser(scope, id)
  const payload = await ctx.request.validateUsing(updateAdminValidator, {
    meta: { userId: user.id },
  })
  if (payload.isActive === false && user.isActive) await assertKeepsActiveSuperadmin(user, ctx)
  const emailChanged = payload.email !== undefined && payload.email !== user.email
  user.merge(payload)
  await user.save()
  // Correo nuevo o cuenta desactivada: se cierran sus sesiones
  if (emailChanged || payload.isActive === false) await revokeTokens(user)
  return ctx.serialize(UserTransformer.transform(user))
}

/** POST .../:id/password { password, passwordConfirmation } o { generate: true } */
export async function setPassword(scope: AdminScope, id: number, ctx: HttpContext) {
  const user = await findScopedUser(scope, id)
  const input = await ctx.request.validateUsing(setPasswordValidator)
  // Temporal salvo que el superadmin cambie la suya propia
  const temporary = ctx.auth.user?.id !== user.id
  const sendEmail = input.sendEmail && temporary
  if (sendEmail) await assertCanSendMail(scope.companyId)
  const generated = await setUserPassword(user, input, { temporary })
  const emailSent = sendEmail
    ? await sendTemporaryPassword(user, generated ?? input.password!)
    : false
  return {
    data: { generatedPassword: generated, emailSent },
    message: t(requestLocale(ctx), 'PASSWORD_CHANGED'),
  }
}

export async function deleteUser(scope: AdminScope, id: number, ctx: HttpContext) {
  const user = await findScopedUser(scope, id)
  if (user.role === 'superadmin') await assertKeepsActiveSuperadmin(user, ctx)
  await user.delete()
  return { message: t(requestLocale(ctx), 'DELETED') }
}
