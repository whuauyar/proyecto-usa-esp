import drive from '@adonisjs/drive/services/main'
import sharp from 'sharp'

/**
 * Versiones reducidas (WebP) de las fotos de trabajos, para que la página
 * pública cargue rápido en el celular:
 * - sm (640 px de ancho): miniaturas de la grilla y del cuaderno
 * - lg (dentro de 1920×1280): fondo rotativo del hero; las verticales quedan en 1280 px de alto
 * El original se conserva para el visor ampliado. Nunca se agrandan fotos pequeñas.
 */
export const VARIANTS = {
  sm: { width: 640, height: undefined, quality: 72 },
  lg: { width: 1920, height: 1280, quality: 75 },
} as const
export type VariantName = keyof typeof VARIANTS
export const VARIANT_NAMES = Object.keys(VARIANTS) as VariantName[]
export const isVariantName = (v: unknown): v is VariantName =>
  typeof v === 'string' && v in VARIANTS

/** Clave de la variante, derivada de la del original: foo/photo-1.jpg → foo/photo-1.sm.webp */
export function variantKey(path: string, name: VariantName) {
  return `${path.replace(/\.[^./]+$/, '')}.${name}.webp`
}

/** Crea (o rehace) las variantes de una foto y devuelve su peso en bytes */
export async function generateVariants(path: string, original?: Buffer | Uint8Array) {
  const input = Buffer.from(original ?? (await drive.use().getBytes(path)))
  const sizes: Record<VariantName, number> = { sm: 0, lg: 0 }
  for (const name of VARIANT_NAMES) {
    const { width, height, quality } = VARIANTS[name]
    const buffer = await sharp(input, { failOn: 'error' })
      .rotate()
      .resize({ width, height, fit: 'inside', withoutEnlargement: true })
      .webp({ quality })
      .toBuffer()
    await drive.use().put(variantKey(path, name), buffer, { contentType: 'image/webp' })
    sizes[name] = buffer.length
  }
  return { original: input.length, ...sizes }
}

/** Borra las variantes de una foto (si no existen, no pasa nada) */
export async function deleteVariants(path: string) {
  for (const name of VARIANT_NAMES) {
    await drive
      .use()
      .delete(variantKey(path, name))
      .catch(() => {})
  }
}

/** Borra el archivo de una foto y sus variantes */
export async function deletePhotoFiles(path: string) {
  await drive
    .use()
    .delete(path)
    .catch(() => {})
  await deleteVariants(path)
}
