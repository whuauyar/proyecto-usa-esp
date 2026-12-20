import type { Estimate, EstimateStatus } from '../../lib/types'

/** Deben coincidir con estimates_controller.ts */
export const TRANSITIONS: Record<EstimateStatus, EstimateStatus[]> = {
  draft: ['sent', 'approved', 'rejected'],
  sent: ['draft', 'approved', 'rejected'],
  approved: ['draft', 'sent', 'rejected', 'invoiced'],
  rejected: ['draft', 'sent'],
  invoiced: ['approved'],
  void: [],
}
export const canEdit = (e: Pick<Estimate, 'status'>) => e.status === 'draft' || e.status === 'sent'
export const canDelete = (e: Pick<Estimate, 'status'>) => e.status === 'draft'
export const canVoid = (e: Pick<Estimate, 'status'>) => ['sent', 'approved', 'rejected', 'invoiced'].includes(e.status)
/** Al pasar a enviado o aprobado una copia con número temporal recibe el definitivo */
export const needsNumber = (e: Pick<Estimate, 'number'>, to: EstimateStatus) =>
  e.number === null && (to === 'sent' || to === 'approved')
