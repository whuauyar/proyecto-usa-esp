import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import User from '#models/user'
import { PASSWORD_MIN, assertPasswordAllowed, setUserPassword } from '#services/account_service'

/**
 * Recupera el acceso a una cuenta sin correo:
 *
 *   node ace user:reset-password <email>              (pide la contraseña nueva, oculta)
 *   node ace user:reset-password <email> --generate   (genera una y la muestra una vez)
 *
 * Cierra todas las sesiones del usuario y anula sus enlaces de recuperación.
 * En Railway: `railway ssh` en el servicio app y ejecútalo allí.
 */
export default class UserResetPassword extends BaseCommand {
  static commandName = 'user:reset-password'
  static description = 'Cambia la contraseña de un usuario (interactiva o generada)'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Correo del usuario' })
  declare email: string

  @flags.boolean({ description: 'Genera una contraseña aleatoria y la muestra una sola vez' })
  declare generate: boolean

  async run() {
    const user = await User.findBy('email', this.email.trim().toLowerCase())
    if (!user) {
      this.logger.error(`No existe ningún usuario con el correo ${this.email}`)
      this.exitCode = 1
      return
    }

    let password: string | undefined
    if (!this.generate) {
      password = await this.prompt.secure(`Contraseña nueva (mínimo ${PASSWORD_MIN} caracteres)`, {
        validate: (value) => {
          if (value.length < PASSWORD_MIN) return `Debe tener al menos ${PASSWORD_MIN} caracteres`
          try {
            assertPasswordAllowed(value, user.email)
          } catch {
            return 'No puede ser igual al correo'
          }
          return true
        },
      })
      const again = await this.prompt.secure('Repite la contraseña')
      if (again !== password) {
        this.logger.error('Las contraseñas no coinciden; no cambié nada')
        this.exitCode = 1
        return
      }
    }

    const generated = await setUserPassword(user, { password, generate: this.generate })
    this.logger.success(`Contraseña de ${user.email} actualizada; sus sesiones se cerraron`)
    if (generated) {
      this.logger.info(`Contraseña generada (cópiala ahora, no se vuelve a mostrar): ${generated}`)
    }
  }
}
