import { JobPhotoSchema } from '#database/schema'
import router from '@adonisjs/core/services/router'
import env from '#start/env'

export default class JobPhoto extends JobPhotoSchema {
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
