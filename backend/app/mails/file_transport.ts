import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { JSONTransport } from '@adonisjs/mail/transports/json'
import type { MailTransportContract, NodeMailerMessage } from '@adonisjs/mail/types'

/**
 * Transporte de desarrollo: no envía nada, guarda cada correo en `tmp/mails`
 * como .json (mensaje completo) y .html (para abrirlo en el navegador).
 */
export class FileTransport implements MailTransportContract {
  #json = new JSONTransport()
  constructor(private directory: string) {}

  async send(message: NodeMailerMessage) {
    const response = await this.#json.send(message)
    await mkdir(this.directory, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const base = join(this.directory, `${stamp}-${response.messageId.replace(/[^\w.-]/g, '')}`)
    await writeFile(`${base}.json`, String(response.original.message))
    if (typeof message.html === 'string') await writeFile(`${base}.html`, message.html)
    return response
  }
}
