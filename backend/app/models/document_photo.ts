import { DocumentPhotoSchema } from '#database/schema'
import router from '@adonisjs/core/services/router'
import env from '#start/env'

export const PHOTO_STAGES = ['before', 'after'] as const
export type PhotoStage = (typeof PHOTO_STAGES)[number]
export type PhotoSize = 'original' | 'sm' | 'lg'

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

/** Foto "Antes" o "Después" de un contrato o de un recibo (privada, nunca en el portafolio) */
export default class DocumentPhoto extends DocumentPhotoSchema {
  declare stage: PhotoStage

  get contentType() {
    return CONTENT_TYPES[this.path.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream'
  }

  /** URL firmada (24 h) del original o de una versión reducida */
  url(size: PhotoSize = 'original') {
    const path = router
      .builder()
      .params({ id: this.id, size: size !== 'original' && !this.hasVariants ? 'original' : size })
      .makeSigned('document_photos.file', { expiresIn: '24h' })
    return `${env.get('APP_URL')}${path}`
  }
}
