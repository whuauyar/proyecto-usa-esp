import { Exception } from '@adonisjs/core/exceptions'

/**
 * Error de la aplicación con un código traducible (ver app/i18n).
 */
export default class AppError extends Exception {
  constructor(code: string, status: number) {
    super(code, { code, status })
  }

  static forbidden() {
    return new AppError('E_FORBIDDEN', 403)
  }

  static inactive() {
    return new AppError('E_ACCOUNT_INACTIVE', 403)
  }

  static noCompany() {
    return new AppError('E_NO_COMPANY', 403)
  }
}
