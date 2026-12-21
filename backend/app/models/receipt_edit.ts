import { ReceiptEditSchema } from '#database/schema'

export type ReceiptChange = { from: string | null; to: string | null }

/** Cambio hecho a un recibo ya firmado: quién, cuándo y cada campo antes → después */
export default class ReceiptEdit extends ReceiptEditSchema {
  declare changes: Record<string, ReceiptChange>
}
