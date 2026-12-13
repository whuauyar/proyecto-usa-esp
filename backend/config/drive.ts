import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig, services } from '@adonisjs/drive'

/**
 * Almacenamiento de archivos (logos, y en el futuro PDFs de invoices y contratos).
 *
 * - fs: carpeta backend/storage (desarrollo; ignorada por git)
 * - s3: cualquier servicio compatible con S3 (buckets de Railway, AWS, R2...)
 *
 * El disco se elige con DRIVE_DISK. Los archivos NO se sirven directamente:
 * pasan por la API (ver LogosController.show) con cabeceras seguras.
 */
const driveConfig = defineConfig({
  default: env.get('DRIVE_DISK'),

  services: {
    fs: services.fs({
      location: app.makePath('storage'),
      serveFiles: false,
      visibility: 'private',
    }),

    s3: services.s3({
      credentials: {
        accessKeyId: env.get('S3_ACCESS_KEY_ID') ?? '',
        secretAccessKey: env.get('S3_SECRET_ACCESS_KEY') ?? '',
      },
      region: env.get('S3_REGION') ?? 'auto',
      bucket: env.get('S3_BUCKET') ?? '',
      endpoint: env.get('S3_ENDPOINT'),
      forcePathStyle: env.get('S3_FORCE_PATH_STYLE') ?? true,
      visibility: 'private',
    }),
  },
})

export default driveConfig

declare module '@adonisjs/drive/types' {
  export interface DriveDisks extends InferDriveDisks<typeof driveConfig> {}
}
