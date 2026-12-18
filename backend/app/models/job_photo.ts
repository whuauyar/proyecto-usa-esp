import { JobPhotoSchema } from '#database/schema'
import router from '@adonisjs/core/services/router'
import env from '#start/env'
import type { VariantName } from '#services/image_variants'

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export default class JobPhoto extends JobPhotoSchema {
  /** Tipo MIME según la extensión con la que se guardó */
  get contentType() {
    return CONTENT_TYPES[this.path.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream'
  }

  /** URL pública estable (solo responde si la foto está marcada como pública) */
  get publicUrl() {
    return `${env.get('APP_URL')}/public/photos/${this.id}`
  }

  /** URL pública de una versión reducida; sin variantes generadas, la del original */
  publicVariantUrl(size: VariantName) {
    return this.hasVariants ? `${this.publicUrl}?size=${size}` : this.publicUrl
  }

  /**
   * URL firmada (válida 24 h) servida por la API. Las fotos no son públicas
   * mientras no exista el portafolio.
   */
  get url() {
    const path = router
      .builder()
      .params({ id: this.id })
      .makeSigned('job_photos.file', { expiresIn: '24h' })
    return `${env.get('APP_URL')}${path}`
  }
}
