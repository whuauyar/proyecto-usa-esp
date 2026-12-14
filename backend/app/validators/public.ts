import vine from '@vinejs/vine'
import { notificationEmails, timezone } from '#validators/rules/notification'
import { CONTACT_SOURCES, CONTACT_STATUSES } from '#models/contact_request'

/**
 * Formulario de contacto de la página pública. `website` es un campo trampa
 * (honeypot): invisible para las personas; si llega con contenido es un bot.
 */
export const publicContactValidator = vine.create({
  name: vine.string().trim().minLength(2).maxLength(150),
  email: vine.string().trim().email().maxLength(254),
  phone: vine
    .string()
    .trim()
    .maxLength(30)
    .regex(/^[0-9+()\-.\s]{7,30}$/)
    .nullable()
    .optional(),
  message: vine.string().trim().minLength(5).maxLength(3000),
  interest: vine.string().trim().maxLength(200).nullable().optional(),
  /** Asunto: obligatorio en el panel de mensajes (chat_widget) */
  subject: vine.string().trim().minLength(2).maxLength(200).optional().requiredWhen('source', '=', 'chat_widget'),
  source: vine.enum(CONTACT_SOURCES).optional(),
  locale: vine.enum(['es', 'en']).optional(),
  website: vine.string().maxLength(500).nullable().optional(),
})

export const contactStatusValidator = vine.create({
  status: vine.enum(CONTACT_STATUSES),
})

export const companySettingsValidator = vine.create({
  notificationEmail: notificationEmails(),
  timezone: timezone(),
  autoApproveRatings: vine.boolean().optional(),
})
