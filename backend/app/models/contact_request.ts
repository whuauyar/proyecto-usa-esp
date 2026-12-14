import { ContactRequestSchema } from '#database/schema'

export const CONTACT_STATUSES = ['new', 'contacted', 'closed'] as const
export type ContactStatus = (typeof CONTACT_STATUSES)[number]
export const CONTACT_SOURCES = ['quote_form', 'chat_widget'] as const
export type ContactSource = (typeof CONTACT_SOURCES)[number]

/** Contacto (lead) enviado desde la página pública de la empresa */
export default class ContactRequest extends ContactRequestSchema {
  declare status: ContactStatus
  declare source: ContactSource
}
