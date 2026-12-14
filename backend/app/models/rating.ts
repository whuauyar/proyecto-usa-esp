import { RatingSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Job from '#models/job'

export const RATING_STATUSES = ['pending', 'approved', 'hidden'] as const
export type RatingStatus = (typeof RATING_STATUSES)[number]

/**
 * Calificación (1 a 5 estrellas) de una obra, enviada por un visitante.
 * El admin solo modera (aprobar, ocultar, eliminar): nunca cambia lo que escribió el visitante.
 */
export default class Rating extends RatingSchema {
  declare status: RatingStatus

  @belongsTo(() => Job)
  declare job: BelongsTo<typeof Job>
}
