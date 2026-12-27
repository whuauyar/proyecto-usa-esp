/**
 * Mensajes de la API en español e inglés.
 *
 * Toda respuesta de error lleva un `code` estable (para que el frontend lo
 * traduzca con sus propios archivos) y un `message` ya traducido según el
 * idioma pedido (cabecera X-Locale o idioma del usuario; inglés por defecto).
 */
import type { HttpContext } from '@adonisjs/core/http'

export type Locale = 'es' | 'en'
export const SUPPORTED_LOCALES: Locale[] = ['es', 'en']
export const DEFAULT_LOCALE: Locale = 'en'

const messages: Record<Locale, Record<string, string>> = {
  es: {
    'E_INVALID_CREDENTIALS': 'Correo o contraseña incorrectos',
    'E_UNAUTHORIZED_ACCESS': 'Debes iniciar sesión',
    'E_FORBIDDEN': 'No tienes permiso para realizar esta acción',
    'E_ACCOUNT_INACTIVE': 'La cuenta o la empresa está desactivada',
    'E_NO_COMPANY': 'El usuario no está asociado a ninguna empresa',
    'E_ROW_NOT_FOUND': 'Recurso no encontrado',
    'E_ROUTE_NOT_FOUND': 'Ruta no encontrada',
    'E_VALIDATION_ERROR': 'Los datos enviados no son válidos',
    'E_SERVER_ERROR': 'Error interno del servidor',
    'E_BACKUP_INVALID': 'El archivo no es un backup válido o está dañado. No se cambió nada',
    'E_BACKUP_TOO_LARGE': 'El backup es demasiado grande. No se cambió nada',
    'E_BACKUP_NEWER': 'El backup es de una versión más nueva de la aplicación. No se cambió nada',
    'E_BACKUP_OTHER_COMPANY': 'El backup no contiene los datos de esta empresa. No se cambió nada',
    'E_BACKUP_SAFETY_COPY': 'No se pudo guardar la copia previa. No se cambió nada',
    'E_BACKUP_BUSY': 'Ya hay una restauración en curso',
    'LOGGED_OUT': 'Sesión cerrada',
    'DELETED': 'Eliminado correctamente',
    'VOIDED': 'Invoice anulado',
    'CONTRACT_VOIDED': 'Contrato anulado',
    'E_NO_SAVED_SIGNATURE': 'Primero guarda tu firma en Mi cuenta',
    'E_SIGNATURE_INVALID': 'La firma no es válida o está vacía',
    'E_DOCUMENT_VOID': 'El documento está anulado',
    'E_RECEIPT_LOCKED': 'El recibo ya está firmado o anulado y no se puede editar',
    'E_RECEIPT_NOT_DRAFT': 'Solo se pueden eliminar recibos sin firmar; anúlalo en su lugar',
    'E_VOID_UNSIGNED': 'Un recibo sin firmar se elimina, no se anula',
    'RECEIPT_VOIDED': 'Recibo anulado',
    'E_CONTRACT_LOCKED': 'Este documento ya no se puede editar (está firmado o anulado)',
    'E_CONTRACT_NOT_DRAFT':
      'Solo se pueden eliminar los borradores; anula el documento en su lugar',
    'E_NOT_PRE_CONTRACT': 'Solo un pre-contrato se puede convertir en contrato',
    'E_PRE_CONTRACT_NOT_ISSUED': 'El pre-contrato debe estar enviado o firmado para convertirlo',
    'E_ALREADY_CONVERTED': 'Este pre-contrato ya tiene un contrato',
    'E_ESTIMATE_NOT_APPROVED': 'El invoice debe estar aprobado',
    'validation.paymentsSum':
      'Los pagos suman {sum} y el precio total es {total}: deben ser iguales',
    'validation.required': 'El campo {field} es obligatorio',
    'validation.string': 'El campo {field} debe ser texto',
    'validation.email': 'El campo {field} debe ser un correo válido',
    'validation.notificationEmails': '«{email}» no es un correo válido',
    'validation.emailListMax': 'Puedes poner como máximo {max} correos, separados por comas',
    'E_MAIL_NOT_CONFIGURED': 'La empresa no tiene configurado su correo de envío',
    'E_SMTP_HOST_NOT_ALLOWED': 'Ese servidor de correo no está permitido',
    'validation.microsoftPersonal':
      'Hotmail, Outlook.com, Live y MSN no permiten enviar desde otras aplicaciones con contraseña. Usa Gmail u otro proveedor',
    'E_RECIPIENT_REQUIRED': 'Indica al menos un destinatario para cada cliente',
    'E_PHONE_REQUIRED': 'Indica un teléfono válido para cada cliente',
    'E_LINK_EXPIRED': 'Este enlace ha caducado',
    'E_TRANSLATE_NOT_CONFIGURED':
      'La traducción automática no está configurada (falta la clave del proveedor)',
    'E_TRANSLATE_QUOTA': 'Se alcanzó el límite diario de traducción gratis',
    'E_TRANSLATE_FAILED': 'No se pudo traducir el texto. Inténtalo de nuevo',
    'validation.notificationEmailsMax':
      'Puedes poner como máximo {max} correos, separados por coma',
    'validation.timezone': 'Zona horaria no válida (ej.: America/New_York)',
    'validation.minLength': 'El campo {field} debe tener al menos {min} caracteres',
    'validation.maxLength': 'El campo {field} no puede superar {max} caracteres',
    'validation.unique': 'El valor de {field} ya está en uso',
    'validation.regex': 'El formato de {field} no es válido',
    'validation.hexColor': 'El campo {field} debe ser un color hexadecimal (#RRGGBB)',
    'validation.enum': 'El valor de {field} no es una opción válida',
    'validation.in': 'El valor de {field} no es una opción válida',
    'validation.boolean': 'El campo {field} debe ser verdadero o falso',
    'validation.url': 'El campo {field} debe ser una URL válida',
    'validation.file': 'El campo {field} debe ser un archivo',
    'validation.file.size': 'El archivo supera el tamaño máximo permitido',
    'validation.file.extname': 'Tipo de archivo no permitido',
    'validation.svgUnsafe': 'El SVG contiene scripts o recursos externos y no se acepta',
    'E_TOO_MANY_REQUESTS': 'Demasiados envíos. Inténtalo de nuevo más tarde',
    'E_RESET_TOKEN_INVALID': 'La contraseña temporal no es válida o ya caducó. Pide una nueva',
    'E_PASSWORD_CHANGE_REQUIRED': 'Antes de seguir, elige tu contraseña definitiva',
    'E_CANNOT_CHANGE_SELF': 'No puedes desactivar ni eliminar tu propia cuenta',
    'E_LAST_SUPERADMIN': 'Debe quedar al menos un superadmin activo',
    'PASSWORD_CHANGED': 'Contraseña actualizada',
    'PASSWORD_RESET_SENT': 'Si el correo está registrado, te enviamos una contraseña temporal',
    'PASSWORD_RESET_DONE': 'Contraseña restablecida. Ya puedes iniciar sesión',
    'validation.confirmed': 'Las contraseñas no coinciden',
    'validation.heicUnsupported':
      'Las fotos HEIC/HEIF (iPhone) no se pueden convertir en el servidor. En el iPhone: Ajustes → Cámara → Formatos → «Más compatible», o súbela desde la web en el móvil',
    'validation.currentPassword': 'La contraseña actual no es correcta',
    'validation.passwordSameAsEmail': 'La contraseña no puede ser igual al correo',
    'validation.passwordSameAsCurrent': 'La contraseña nueva debe ser distinta de la actual',
    'E_ALREADY_RATED': 'Ya calificaste este trabajo. ¡Gracias!',
    'RATING_RECEIVED': '¡Gracias! Tu calificación se publicará cuando la revisemos',
    'RATING_PUBLISHED': '¡Gracias por tu calificación!',
    'CONTACT_RECEIVED': 'Gracias. Recibimos tu mensaje y te contactaremos pronto',
    'validation.jobCustomer': 'La obra no tiene cliente: asígnale uno antes de crear un invoice',
    'validation.fileContent': 'El contenido del archivo no corresponde a un formato admitido',
    'validation.embedUrl': 'Pega un enlace válido de YouTube o Vimeo',
    'validation.heroMissingFile': 'Primero sube el archivo o elige una foto',
    'validation.default': 'El campo {field} no es válido',
  },
  en: {
    'E_INVALID_CREDENTIALS': 'Invalid email or password',
    'E_UNAUTHORIZED_ACCESS': 'You must sign in',
    'E_FORBIDDEN': 'You are not allowed to perform this action',
    'E_ACCOUNT_INACTIVE': 'The account or the company is disabled',
    'E_NO_COMPANY': 'The user is not linked to any company',
    'E_ROW_NOT_FOUND': 'Resource not found',
    'E_ROUTE_NOT_FOUND': 'Route not found',
    'E_VALIDATION_ERROR': 'The submitted data is not valid',
    'E_SERVER_ERROR': 'Internal server error',
    'E_BACKUP_INVALID': 'The file is not a valid backup or is damaged. Nothing was changed',
    'E_BACKUP_TOO_LARGE': 'The backup is too large. Nothing was changed',
    'E_BACKUP_NEWER': 'The backup is from a newer version of the app. Nothing was changed',
    'E_BACKUP_OTHER_COMPANY': 'The backup does not contain this company. Nothing was changed',
    'E_BACKUP_SAFETY_COPY': 'The safety copy could not be saved. Nothing was changed',
    'E_BACKUP_BUSY': 'A restore is already in progress',
    'LOGGED_OUT': 'Signed out',
    'DELETED': 'Deleted successfully',
    'VOIDED': 'Invoice voided',
    'CONTRACT_VOIDED': 'Contract voided',
    'E_NO_SAVED_SIGNATURE': 'Save your signature in My account first',
    'E_SIGNATURE_INVALID': 'The signature is not valid or is empty',
    'E_DOCUMENT_VOID': 'The document is voided',
    'E_RECEIPT_LOCKED': 'The receipt is already signed or voided and can no longer be edited',
    'E_RECEIPT_NOT_DRAFT': 'Only unsigned receipts can be deleted; void it instead',
    'E_VOID_UNSIGNED': 'An unsigned receipt is deleted, not voided',
    'RECEIPT_VOIDED': 'Receipt voided',
    'E_CONTRACT_LOCKED': 'This document can no longer be edited (signed or voided)',
    'E_CONTRACT_NOT_DRAFT': 'Only drafts can be deleted; void the document instead',
    'E_NOT_PRE_CONTRACT': 'Only a pre-contract can be converted into a contract',
    'E_PRE_CONTRACT_NOT_ISSUED': 'The pre-contract must be sent or signed to convert it',
    'E_ALREADY_CONVERTED': 'This pre-contract already has a contract',
    'E_ESTIMATE_NOT_APPROVED': 'The invoice must be approved',
    'validation.paymentsSum':
      'Payments add up to {sum} and the total price is {total}: they must match',
    'validation.required': 'The {field} field is required',
    'validation.string': 'The {field} field must be text',
    'validation.email': 'The {field} field must be a valid email',
    'validation.notificationEmails': '“{email}” is not a valid email',
    'validation.emailListMax': 'You can enter at most {max} emails, separated by commas',
    'E_MAIL_NOT_CONFIGURED': 'The company has not set up its sending email',
    'E_SMTP_HOST_NOT_ALLOWED': 'That mail server is not allowed',
    'validation.microsoftPersonal':
      'Hotmail, Outlook.com, Live and MSN do not allow sending from other apps with a password. Use Gmail or another provider',
    'E_RECIPIENT_REQUIRED': 'Enter at least one recipient for each customer',
    'E_PHONE_REQUIRED': 'Enter a valid phone number for each customer',
    'E_LINK_EXPIRED': 'This link has expired',
    'E_TRANSLATE_NOT_CONFIGURED':
      'Automatic translation is not configured (the provider key is missing)',
    'E_TRANSLATE_QUOTA': 'The daily free translation limit has been reached',
    'E_TRANSLATE_FAILED': 'The text could not be translated. Please try again',
    'validation.notificationEmailsMax': 'You can enter at most {max} emails, separated by commas',
    'validation.timezone': 'Invalid time zone (e.g. America/New_York)',
    'validation.minLength': 'The {field} field must have at least {min} characters',
    'validation.maxLength': 'The {field} field must not exceed {max} characters',
    'validation.unique': 'The {field} value is already taken',
    'validation.regex': 'The {field} format is not valid',
    'validation.hexColor': 'The {field} field must be a hex color (#RRGGBB)',
    'validation.enum': 'The {field} value is not a valid option',
    'validation.in': 'The {field} value is not a valid option',
    'validation.boolean': 'The {field} field must be true or false',
    'validation.url': 'The {field} field must be a valid URL',
    'validation.file': 'The {field} field must be a file',
    'validation.file.size': 'The file exceeds the maximum allowed size',
    'validation.file.extname': 'File type not allowed',
    'validation.svgUnsafe': 'The SVG contains scripts or external resources and is not accepted',
    'E_TOO_MANY_REQUESTS': 'Too many submissions. Please try again later',
    'E_RESET_TOKEN_INVALID':
      'The temporary password is not valid or has expired. Ask for a new one',
    'E_PASSWORD_CHANGE_REQUIRED': 'Before continuing, choose your own password',
    'E_CANNOT_CHANGE_SELF': 'You cannot deactivate or delete your own account',
    'E_LAST_SUPERADMIN': 'At least one active superadmin must remain',
    'PASSWORD_CHANGED': 'Password updated',
    'PASSWORD_RESET_SENT': 'If the email is registered, we sent you a temporary password',
    'PASSWORD_RESET_DONE': 'Password reset. You can sign in now',
    'validation.confirmed': 'The passwords do not match',
    'validation.heicUnsupported':
      'HEIC/HEIF photos (iPhone) cannot be converted on the server. On the iPhone: Settings → Camera → Formats → "Most Compatible", or upload it from the website on the phone',
    'validation.currentPassword': 'The current password is not correct',
    'validation.passwordSameAsEmail': 'The password cannot be the same as the email',
    'validation.passwordSameAsCurrent': 'The new password must be different from the current one',
    'E_ALREADY_RATED': 'You already rated this work. Thank you!',
    'RATING_RECEIVED': 'Thank you! Your rating will be published after review',
    'RATING_PUBLISHED': 'Thank you for your rating!',
    'CONTACT_RECEIVED': 'Thank you. We received your message and will contact you soon',
    'validation.jobCustomer': 'The job has no customer: assign one before creating an invoice',
    'validation.fileContent': 'The file content is not a supported format',
    'validation.embedUrl': 'Paste a valid YouTube or Vimeo link',
    'validation.heroMissingFile': 'Upload the file or pick a photo first',
    'validation.default': 'The {field} field is not valid',
  },
}

export function t(locale: Locale, key: string, params: Record<string, unknown> = {}): string {
  const template = messages[locale][key] ?? messages[DEFAULT_LOCALE][key] ?? key
  return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`))
}

export function hasMessage(key: string) {
  return key in messages[DEFAULT_LOCALE]
}

function normalize(value?: string | null): Locale | null {
  if (!value) return null
  const short = value.toLowerCase().slice(0, 2)
  return (SUPPORTED_LOCALES as string[]).includes(short) ? (short as Locale) : null
}

/**
 * Idioma de la petición: X-Locale (el idioma elegido en la web) > idioma del usuario
 * conectado > inglés. El idioma del navegador (Accept-Language) no se usa.
 */
export function requestLocale(ctx: HttpContext): Locale {
  const header = normalize(ctx.request.header('x-locale'))
  if (header) return header
  const user = (ctx as any).auth?.user as { locale?: string } | undefined
  return normalize(user?.locale) ?? DEFAULT_LOCALE
}
