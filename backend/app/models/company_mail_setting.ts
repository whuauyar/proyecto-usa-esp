import encryption from '@adonisjs/core/services/encryption'
import { CompanyMailSettingSchema } from '#database/schema'

/** Cuenta de correo (SMTP) con la que una empresa envía sus documentos y avisos */
export default class CompanyMailSetting extends CompanyMailSettingSchema {
  static table = 'company_mail_settings'

  /** null si no se puede descifrar (cambió APP_KEY): hay que volver a escribir la contraseña */
  get password(): string | null {
    return encryption.decrypt<string>(this.passwordEncrypted)
  }

  set password(value: string | null) {
    this.passwordEncrypted = encryption.encrypt(value ?? '')
  }
}
