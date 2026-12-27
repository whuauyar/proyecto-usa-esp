import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import type Company from '#models/company'
import type ContactRequest from '#models/contact_request'
import NewContactNotification from '#mails/new_contact_notification'
import { ownMailer, platformMailer } from '#services/company_mailer'
import { splitEmails } from '#validators/rules/notification'

/** Destinatarios del aviso: el correo de avisos o, si no hay, el correo de la empresa */
export function notificationRecipients(company: Company) {
  const list = splitEmails(company.notificationEmail)
  return list.length ? list : splitEmails(company.email)
}

const TIMEOUT_MS = 10_000

/**
 * Envía el aviso de un contacto nuevo y guarda el resultado en el contacto
 * (notified_at o notify_error). Nunca lanza: el contacto ya está guardado.
 */
export async function notifyContact(company: Company, contact: ContactRequest) {
  const recipients = notificationRecipients(company)
  if (!recipients.length) return
  try {
    const mailer = (await ownMailer(company)) ?? platformMailer(company)
    await Promise.race([
      mailer.send(new NewContactNotification(company, contact, recipients)),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Tiempo de espera agotado')), TIMEOUT_MS).unref()),
    ])
    contact.notifiedAt = DateTime.now()
    contact.notifyError = null
  } catch (error) {
    contact.notifyError = String((error as Error)?.message ?? error).slice(0, 500)
    logger.error({ err: error, contactId: contact.id }, 'No se pudo enviar el aviso de contacto')
  }
  await contact.save()
}
