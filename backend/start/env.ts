/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string({ format: 'url', tld: false }),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database (PostgreSQL). DATABASE_URL tiene prioridad (Railway lo inyecta).
  DATABASE_URL: Env.schema.string.optional(),
  DB_SSL: Env.schema.boolean.optional(),
  DB_HOST: Env.schema.string.optional({ format: 'host' }),
  DB_PORT: Env.schema.number.optional(),
  DB_USER: Env.schema.string.optional(),
  DB_PASSWORD: Env.schema.string.optional(),
  DB_DATABASE: Env.schema.string.optional(),
  // Variables estándar de PostgreSQL (Railway las inyecta); se usan si faltan las DB_*
  PGHOST: Env.schema.string.optional({ format: 'host' }),
  PGPORT: Env.schema.number.optional(),
  PGUSER: Env.schema.string.optional(),
  PGPASSWORD: Env.schema.string.optional(),
  PGDATABASE: Env.schema.string.optional(),

  // Seeder de desarrollo (db:seed): contraseñas de las cuentas de prueba locales
  SEED_SUPERADMIN_PASSWORD: Env.schema.string.optional(),
  SEED_COMPANY_ADMIN_PASSWORD: Env.schema.string.optional(),

  // Puesta en marcha de producción (node ace setup:production)
  SUPERADMIN_EMAIL: Env.schema.string.optional({ format: 'email' }),
  SUPERADMIN_PASSWORD: Env.schema.string.optional(),
  BBB_ADMIN_EMAIL: Env.schema.string.optional({ format: 'email' }),
  BBB_ADMIN_PASSWORD: Env.schema.string.optional(),

  // Proxies de confianza delante de la app (Railway: 1). Sirve para la IP real del visitante.
  TRUST_PROXY_HOPS: Env.schema.number.optional(),

  // CORS: orígenes permitidos en producción (separados por coma)
  CORS_ORIGIN: Env.schema.string.optional(),

  // Archivos (logos, PDFs): disco 'fs' (local) o 's3' (Railway Buckets / S3 compatible)
  DRIVE_DISK: Env.schema.enum(['fs', 's3'] as const),
  S3_ENDPOINT: Env.schema.string.optional(),
  S3_BUCKET: Env.schema.string.optional(),
  S3_REGION: Env.schema.string.optional(),
  S3_ACCESS_KEY_ID: Env.schema.string.optional(),
  S3_SECRET_ACCESS_KEY: Env.schema.string.optional(),
  S3_FORCE_PATH_STYLE: Env.schema.boolean.optional(),

  // Límite de peticiones (formulario de contacto público): memory | database
  LIMITER_STORE: Env.schema.enum(['database', 'memory'] as const),

  // Correo. MAIL_MAILER=file guarda los correos en tmp/mails (desarrollo);
  // MAIL_MAILER=smtp los envía por SMTP (p. ej. Gmail con contraseña de aplicación; en Railway requiere plan Pro);
  // MAIL_MAILER=resend los envía por la API HTTP de Resend (producción).
  // MAIL_MAILER=brevo usa la API HTTP de Brevo (BREVO_API_KEY). MAIL_MAILER=log solo registra.
  // Sin MAIL_MAILER: brevo, resend o smtp según la clave que haya; si no, 'file' en desarrollo y 'none' en producción
  // ('none' no envía nada y deja el motivo en el contacto, sin romper el formulario).
  MAIL_MAILER: Env.schema.enum.optional(['file', 'smtp', 'resend', 'brevo', 'log', 'none'] as const),
  MAIL_FROM_NAME: Env.schema.string.optional(),
  MAIL_FROM_ADDRESS: Env.schema.string.optional(),
  RESEND_API_KEY: Env.schema.string.optional(),
  // Brevo (API HTTP): remitente individual verificado, sin dominio propio
  BREVO_API_KEY: Env.schema.string.optional(),
  SMTP_HOST: Env.schema.string.optional(),
  SMTP_PORT: Env.schema.number.optional(),
  SMTP_USER: Env.schema.string.optional(),
  SMTP_PASSWORD: Env.schema.string.optional(),
  // Fuerza TLS directo (true) o STARTTLS (false); por defecto true solo con el puerto 465
  SMTP_SECURE: Env.schema.boolean.optional(),
  // Nombre EHLO; por defecto RAILWAY_PUBLIC_DOMAIN
  SMTP_HELO_NAME: Env.schema.string.optional(),

  // Botón de traducir ES⇄EN. Proveedor: TRANSLATE_PROVIDER o, si falta, DeepL (DEEPL_API_KEY),
  // luego Anthropic (ANTHROPIC_API_KEY) y, sin ninguna clave, MyMemory (gratis, sin registro).
  TRANSLATE_PROVIDER: Env.schema.enum.optional(['deepl', 'mymemory', 'anthropic'] as const),
  DEEPL_API_KEY: Env.schema.string.optional(),
  MYMEMORY_EMAIL: Env.schema.string.optional(),
  ANTHROPIC_API_KEY: Env.schema.string.optional(),
  TRANSLATE_MODEL: Env.schema.string.optional(),

  // Verificación del sitio en Google Search Console y Bing Webmaster Tools (contenido de la metaetiqueta)
  GOOGLE_SITE_VERIFICATION: Env.schema.string.optional(),
  BING_SITE_VERIFICATION: Env.schema.string.optional(),

  // URL pública del frontend (para el link de la página pública en los correos)
  FRONTEND_URL: Env.schema.string.optional({ format: 'url', tld: false }),
})
