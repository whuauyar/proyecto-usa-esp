/**
 * Opciones SMTP a partir de las variables de entorno.
 *
 * - SMTP_PORT 465 → TLS directo; 587 (por defecto) → STARTTLS obligatorio.
 *   SMTP_SECURE=true/false fuerza el modo si el proveedor usa otro puerto.
 * - Tiempos de espera cortos: si el servidor SMTP no responde, el formulario de contacto
 *   y el envío de documentos fallan en segundos con un error claro en vez de quedarse colgados.
 */
export type SmtpEnv = {
  SMTP_HOST?: string
  SMTP_PORT?: number
  SMTP_SECURE?: boolean
  SMTP_USER?: string
  SMTP_PASSWORD?: string
  /** Nombre con el que el servidor se presenta (EHLO); por defecto el dominio público de Railway */
  SMTP_HELO_NAME?: string
}

export function smtpOptions(e: SmtpEnv) {
  const port = e.SMTP_PORT ?? 587
  const secure = e.SMTP_SECURE ?? port === 465
  return {
    host: e.SMTP_HOST ?? 'localhost',
    port,
    secure,
    // En 587 exige STARTTLS: nunca manda la contraseña en claro
    requireTLS: !secure && port !== 25,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    // Sin esto nodemailer usa el nombre interno del contenedor (aleatorio), que algunos filtros
    // antispam penalizan al leer la cabecera Received
    ...(e.SMTP_HELO_NAME ? { name: e.SMTP_HELO_NAME } : {}),
    ...(e.SMTP_USER
      ? { auth: { type: 'login' as const, user: e.SMTP_USER, pass: e.SMTP_PASSWORD ?? '' } }
      : {}),
  }
}

/**
 * Remitente efectivo. Con SMTP y sin MAIL_FROM_ADDRESS se usa SMTP_USER si es un correo
 * (Gmail y Outlook reescriben o rechazan un remitente distinto de la cuenta autenticada).
 */
export function resolveFromAddress(
  provider: string,
  e: { MAIL_FROM_ADDRESS?: string; SMTP_USER?: string }
): string | null {
  if (e.MAIL_FROM_ADDRESS) return e.MAIL_FROM_ADDRESS
  if (provider === 'smtp' && e.SMTP_USER?.includes('@')) return e.SMTP_USER
  return null
}
