import { randomUUID } from 'node:crypto'
import drive from '@adonisjs/drive/services/main'
import logger from '@adonisjs/core/services/logger'
import { processUploadedImage } from '#services/image_processing'
import { generateVariants } from '#services/image_variants'

/**
 * Procesa la foto (sharp), la guarda en el almacenamiento con sus versiones reducidas
 * y devuelve la clave. Si las variantes fallan, la foto se guarda igual (se sirve el original).
 * `folder` va bajo companies/:id/ (p. ej. "jobs/12" o "portfolio").
 */
export async function savePhotoFile(
  companyId: number,
  folder: string,
  file: { tmpPath?: string; extname?: string }
) {
  const processed = await processUploadedImage(file.tmpPath!, file.extname ?? '')
  const key = `companies/${companyId}/${folder}/photo-${randomUUID()}.${processed.ext}`
  await drive.use().put(key, processed.buffer, { contentType: processed.contentType })
  let hasVariants = false
  try {
    await generateVariants(key, processed.buffer)
    hasVariants = true
  } catch (error) {
    logger.warn({ err: error, key }, 'no se pudieron generar las variantes de la foto')
  }
  return { key, hasVariants }
}
