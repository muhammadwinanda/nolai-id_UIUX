import { useOutletContext } from 'react-router'
import type { AccessAction, Me, OrganizerEvent, Permissions } from '@/lib/types'

/** Konteks dasbor (dari AppLayout): akun, penyelenggara aktif, event aktif, dan hak akses. */
export interface DashboardContext {
  me: Me
  org: Me['organizers'][number]
  events: OrganizerEvent[]
  event: OrganizerEvent | null
  setEventId: (id: string) => void
  reloadEvents: () => void
  /** Hak akses saya di penyelenggara ini (GET …/access/me). Pemilik = semua modul. */
  permissions: Permissions
  /** Boleh melakukan `action` pada modul? Hanya untuk tampilan — backend tetap memeriksa. */
  can: (module: string, action?: AccessAction) => boolean
  /** Event yang saya pegang ("ruangan akses"); null = semua event. */
  eventScope: string[] | null
  reloadAccess: () => void
}

export const useDashboard = () => useOutletContext<DashboardContext>()

/** Prefix endpoint dasbor penyelenggara. */
export const orgPath = (c: Pick<DashboardContext, 'org'>, path = '') => `/organizer/${c.org.id}${path}`
