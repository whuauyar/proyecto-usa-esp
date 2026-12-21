import { DocumentSendSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

export const SENDABLE_TYPES = ['estimate', 'invoice', 'contract', 'receipt'] as const
export type SendableType = (typeof SENDABLE_TYPES)[number]
export type SendChannel = 'email' | 'whatsapp'
export type SendStatus = 'sent' | 'failed' | 'prepared'

const json = { prepare: (v: unknown) => (v === null || v === undefined ? null : JSON.stringify(v)) }

/** Registro de un envío por correo o WhatsApp de uno o varios documentos del mismo cliente */
export default class DocumentSend extends DocumentSendSchema {
  declare documentType: SendableType
  declare channel: SendChannel
  declare status: SendStatus

  @column(json)
  declare documentIds: number[]

  @column(json)
  declare recipients: string[]

  @column(json)
  declare cc: string[] | null
}
