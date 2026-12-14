import { ContactRequestSchema } from '#database/schema'

export const CONTACT_STATUSES = ['new', 'contacted', 'closed'] as const
export type ContactStatus = (typeof CONTACT_STATUSES)[number]

/** Contacto (lead) enviado desde la página pública de la empresa */
export default class ContactRequest extends ContactRequestSchema {
  declare status: ContactStatus
}
