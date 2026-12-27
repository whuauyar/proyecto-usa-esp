/*
|--------------------------------------------------------------------------
| Límites de peticiones
|--------------------------------------------------------------------------
*/
import limiter from '@adonisjs/limiter/services/main'

/**
 * Formulario de contacto público: 5 envíos por hora por IP y empresa.
 * Se consume después de validar, para que un error de tipeo no gaste intentos.
 * consume() lanza E_TOO_MANY_REQUESTS (429) al superar el límite.
 */
export const contactLimiter = () => limiter.use({ requests: 5, duration: '1 hour' })

/** Calificaciones públicas: 3 por día por IP */
export const ratingLimiter = () => limiter.use({ requests: 3, duration: '1 day' })

/** Recuperar contraseña: 3 por hora por IP y 3 por hora por correo */
export const forgotPasswordLimiter = () => limiter.use({ requests: 3, duration: '1 hour' })

/** Botón de traducir: 60 traducciones cada 10 minutos por usuario */
export const translateLimiter = () => limiter.use({ requests: 60, duration: '10 mins' })

/** Guardar o probar la cuenta de correo: 20 intentos cada 10 minutos por empresa */
export const mailAccountLimiter = () => limiter.use({ requests: 20, duration: '10 mins' })
