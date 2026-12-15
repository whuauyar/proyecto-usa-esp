import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { fieldError } from '#services/account_service'

/** Tamaño máximo después de procesar (el navegador ya comprime antes de subir) */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_SIDE = 2000

const OUTPUT: Record<string, { ext: string; contentType: string }> = {
  jpeg: { ext: 'jpg', contentType: 'image/jpeg' },
  webp: { ext: 'webp', contentType: 'image/webp' },
  png: { ext: 'png', contentType: 'image/png' },
}

/** ¿Esta instalación de sharp decodifica HEIC/HEIF (fotos de iPhone)? */
export function heicSupported() {
  const suffixes =
    (sharp.format.heif?.input as { fileSuffix?: string[] } | undefined)?.fileSuffix ?? []
  return suffixes.includes('.heic') || suffixes.includes('.heif')
}

/**
 * Normaliza una foto subida: gira según EXIF, limita el lado mayor a 2000 px, quita los
 * metadatos (GPS incluido) y la vuelve a codificar (JPEG/WEBP al 82 %; PNG sin pérdida).
 * HEIC/HEIF se convierte a JPEG si sharp lo soporta; si no, error claro (heicUnsupported).
 * El límite de 8 MB se comprueba después de procesar.
 */
export async function processUploadedImage(tmpPath: string, extname = '', field = 'photo') {
  const input = await readFile(tmpPath)
  let format: string | undefined
  try {
    const meta = await sharp(input).metadata()
    format = meta.format
  } catch {
    format = undefined
  }
  const isHeif = format === 'heif' || ['heic', 'heif'].includes(extname.toLowerCase())
  if (!format || (isHeif && !heicSupported())) {
    throw fieldError(field, isHeif ? 'heicUnsupported' : 'fileContent')
  }
  if (!['jpeg', 'png', 'webp', 'heif'].includes(format)) throw fieldError(field, 'fileContent')

  const target = format === 'heif' ? 'jpeg' : format
  let pipeline = sharp(input, { failOn: 'error' })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
  if (target === 'jpeg') pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true })
  else if (target === 'webp') pipeline = pipeline.webp({ quality: 82 })
  else pipeline = pipeline.png({ compressionLevel: 9 })

  const buffer = await pipeline.toBuffer()
  if (buffer.length > MAX_IMAGE_BYTES) throw fieldError(field, 'file_size', { size: '8mb' })
  return { buffer, ...OUTPUT[target] }
}
