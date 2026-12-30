import vine from '@vinejs/vine'
import { mailFromName } from '#validators/company'

/** 465 usa TLS directo; 587 y 2525, STARTTLS obligatorio */
export const SMTP_PORTS = [465, 587, 2525] as const

export const companyMailValidator = vine.create({
  fromAddress: vine.string().trim().toLowerCase().email().maxLength(254),
  fromName: mailFromName(),
  provider: vine.enum(['gmail', 'yahoo', 'icloud', 'other']).optional(),
  host: vine
    .string()
    .trim()
    .toLowerCase()
    .maxLength(255)
    .regex(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/),
  port: vine.number().in([...SMTP_PORTS]),
  username: vine.string().trim().maxLength(254),
  /** Vacía = conservar la guardada */
  password: vine.string().maxLength(500).nullable().optional(),
})
