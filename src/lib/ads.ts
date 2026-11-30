import type { AdStatus } from './types'

export const AD_STATUS: Record<AdStatus, string> = {
  pending: 'Menunggu persetujuan',
  approved: 'Tayang',
  rejected: 'Ditolak',
  taken_down: 'Diturunkan',
}

export const AD_TONE: Record<AdStatus, 'warning' | 'success' | 'danger' | 'neutral'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  taken_down: 'neutral',
}
