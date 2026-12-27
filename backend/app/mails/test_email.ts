import { BaseMail } from '@adonisjs/mail'

const esc = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Correo de prueba; `via` es el proveedor de la plataforma o el nombre de la empresa */
export default class TestEmail extends BaseMail {
  constructor(
    private to: string,
    private via: string
  ) {
    super()
  }

  prepare() {
    const when = new Date().toISOString()
    const via = esc(this.via)
    this.message
      .to(this.to)
      .subject('Test email / Correo de prueba')
      .text(
        `This is a test email sent with "${this.via}" at ${when}.\nEste es un correo de prueba enviado con "${this.via}".`
      )
      .html(
        `<p>This is a test email sent with <b>${via}</b> at ${when}.</p><p>Este es un correo de prueba enviado con <b>${via}</b>.</p>`
      )
  }
}
