import vine from '@vinejs/vine'
import { PASSWORD_MAX, PASSWORD_MIN } from '#services/account_service'

/** Contraseña nueva con confirmación (campo passwordConfirmation) */
const newPassword = () =>
  vine.string().minLength(PASSWORD_MIN).maxLength(PASSWORD_MAX).confirmed({
    confirmationField: 'passwordConfirmation',
  })

const email = () => vine.string().trim().toLowerCase().email().maxLength(254)

const uniqueEmail = () =>
  email().unique({
    table: 'users',
    column: 'email',
    filter: (db, _value, field) => {
      if (field.meta.userId) db.whereNot('id', field.meta.userId)
    },
  })

/* ------------------------------- Mi cuenta ------------------------------- */

export const updateProfileValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(150).optional(),
  locale: vine.enum(['es', 'en']).optional(),
})

export const changeEmailValidator = vine.withMetaData<{ userId: number }>().create({
  email: uniqueEmail(),
  currentPassword: vine.string().maxLength(PASSWORD_MAX),
})

export const changePasswordValidator = vine.create({
  currentPassword: vine.string().maxLength(PASSWORD_MAX),
  password: newPassword(),
})

/* --------------------------- Recuperar contraseña --------------------------- */

export const forgotPasswordValidator = vine.create({
  email: email(),
})

export const resetPasswordValidator = vine.create({
  token: vine.string().trim().maxLength(200),
  password: newPassword(),
})

/* ------------------- Administradores (lo usa el superadmin) ------------------- */

/** Alta: contraseña escrita (con confirmación) o generada */
export const createAdminValidator = vine.withMetaData<{ userId?: number }>().create({
  fullName: vine.string().trim().minLength(2).maxLength(150),
  email: uniqueEmail(),
  password: newPassword().optional().requiredIfMissing('generatePassword'),
  generatePassword: vine.boolean().optional(),
  /** Enviar la contraseña (temporal) por correo al usuario */
  sendEmail: vine.boolean().optional(),
  locale: vine.enum(['es', 'en']).optional(),
  isActive: vine.boolean().optional(),
})

export const updateAdminValidator = vine.withMetaData<{ userId: number }>().create({
  fullName: vine.string().trim().minLength(2).maxLength(150).optional(),
  email: uniqueEmail().optional(),
  locale: vine.enum(['es', 'en']).optional(),
  isActive: vine.boolean().optional(),
})

export const setPasswordValidator = vine.create({
  password: newPassword().optional().requiredIfMissing('generate'),
  generate: vine.boolean().optional(),
  /** Enviar la contraseña temporal por correo al usuario */
  sendEmail: vine.boolean().optional(),
})
