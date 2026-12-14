/*
|--------------------------------------------------------------------------
| Eventos
|--------------------------------------------------------------------------
*/
import emitter from '@adonisjs/core/services/emitter'
import logger from '@adonisjs/core/services/logger'

// Un correo en cola que falla no rompe nada: se deja constancia en el log
emitter.on('queued:mail:error', ({ error, mailerName }) => {
  logger.error({ err: error, mailer: mailerName }, 'Falló el envío de un correo en segundo plano')
})
