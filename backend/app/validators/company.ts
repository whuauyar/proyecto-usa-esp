import vine from '@vinejs/vine'
import { notificationEmails, timezone } from '#validators/rules/notification'

const hexColor = () =>
  vine
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
const slug = () =>
  vine
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .maxLength(100)

const optionalFields = {
  legalName: vine.string().trim().maxLength(200).nullable().optional(),
  secondaryColor: hexColor().nullable().optional(),
  whatsappNumber: vine.string().trim().maxLength(30).nullable().optional(),
  email: vine.string().trim().email().maxLength(254).nullable().optional(),
  notificationEmail: notificationEmails(),
  timezone: timezone(),
  phone: vine.string().trim().maxLength(30).nullable().optional(),
  address: vine.string().trim().maxLength(300).nullable().optional(),
  licenseInfo: vine.string().trim().maxLength(300).nullable().optional(),
  registrationNumber: vine.string().trim().maxLength(50).nullable().optional(),
  insuranceInfo: vine.string().trim().maxLength(300).nullable().optional(),
  industry: vine.string().trim().maxLength(100).nullable().optional(),
  defaultLocale: vine.enum(['es', 'en']).optional(),
  isActive: vine.boolean().optional(),
}

/** Nombre visible del remitente; se guarda en la cuenta de correo de la empresa */
export const mailFromName = () => vine.string().trim().maxLength(150).nullable().optional()

export const createCompanyValidator = vine.create({
  name: vine.string().trim().minLength(2).maxLength(150),
  slug: slug().unique({ table: 'companies', column: 'slug' }),
  primaryColor: hexColor().optional(),
  ...optionalFields,
})

export const updateCompanyValidator = vine.withMetaData<{ companyId: number }>().create({
  name: vine.string().trim().minLength(2).maxLength(150).optional(),
  slug: slug()
    .unique({
      table: 'companies',
      column: 'slug',
      filter: (db, _value, field) => {
        db.whereNot('id', field.meta.companyId)
      },
    })
    .optional(),
  primaryColor: hexColor().optional(),
  mailFromName: mailFromName(),
  ...optionalFields,
})
