import type { EventDetail } from './types'

/** GET /organizer/:id/events/:eventId — bentuk yang dipakai pratinjau page builder. */
export interface OrganizerEventDetail {
  id: string
  slug: string
  name: string
  tagline: string | null
  description: string | null
  eventType: EventDetail['eventType']
  startAt: string
  timezone: string
  venue: string | null
  venueAddress: string | null
  status: EventDetail['status']
  registrationOpenAt: string | null
  registrationCloseAt: string | null
  serviceFee: number
  maxParticipantsPerOrder: number
  paymentTimeoutMinutes: number
  holdAt: string | null
  publicNotice: string | null
  racepackInfo: EventDetail['racepackInfo']
  branding?: { logoUrl: string | null; bannerUrl: string | null; primaryColor: string; accentColor: string; showPoweredBy: boolean } | null
  categories: {
    id: string
    code: string
    name: string
    distanceKm: number
    quota: number
    soldCount: number
    reservedCount: number
    cutoffMinutes: number | null
    minAge: number | null
    maxAge: number | null
    isActive: boolean
    tiers: { id: string; name: string; price: number; quota: number | null; soldCount: number; reservedCount: number; startsAt: string | null; endsAt: string | null; isActive: boolean }[]
  }[]
}

/** Data event dasbor → bentuk halaman publik, supaya pratinjau sama dengan yang dilihat pengunjung. */
export function toPreviewEvent(e: OrganizerEventDetail, org: { name: string; slug: string; region: string | null }): EventDetail {
  const now = new Date()
  const br = e.branding
  return {
    id: e.id,
    slug: e.slug,
    name: e.name,
    tagline: e.tagline,
    description: e.description,
    eventType: e.eventType,
    startAt: e.startAt,
    timezone: e.timezone,
    venue: e.venue,
    venueAddress: e.venueAddress,
    region: org.region,
    status: e.status,
    registrationOpenAt: e.registrationOpenAt,
    registrationCloseAt: e.registrationCloseAt,
    registrationOpen: true,
    onHold: !!e.holdAt,
    notice: e.publicNotice,
    waitingRoom: false,
    serviceFee: e.serviceFee,
    maxParticipantsPerOrder: e.maxParticipantsPerOrder,
    paymentTimeoutMinutes: e.paymentTimeoutMinutes,
    racepackInfo: e.racepackInfo,
    organizer: { name: org.name, slug: org.slug, logoUrl: null },
    branding: {
      logoUrl: br?.logoUrl ?? null,
      bannerUrl: br?.bannerUrl ?? null,
      primaryColor: br?.primaryColor ?? '#1f4fd0',
      accentColor: br?.accentColor ?? '#ee7a2f',
      theme: null,
      poweredBy: br?.showPoweredBy === false ? null : 'Powered by Nolaid',
    },
    categories: e.categories
      .filter((c) => c.isActive)
      .map((c) => {
        const tiers = c.tiers.filter((t) => t.isActive)
        const current = tiers.find(
          (t) => (!t.startsAt || new Date(t.startsAt) <= now) && (!t.endsAt || new Date(t.endsAt) > now) && (t.quota == null || t.soldCount + t.reservedCount < t.quota),
        )
        return {
          id: c.id,
          code: c.code,
          name: c.name,
          distanceKm: c.distanceKm,
          cutoffMinutes: c.cutoffMinutes,
          minAge: c.minAge,
          maxAge: c.maxAge,
          quota: c.quota,
          remaining: Math.max(c.quota - c.soldCount - c.reservedCount, 0),
          currentPrice: current ? { priceTierId: current.id, name: current.name, price: current.price, endsAt: current.endsAt } : null,
          tiers: tiers.map((t) => ({ name: t.name, price: t.price, startsAt: t.startsAt, endsAt: t.endsAt, soldOut: t.quota != null && t.soldCount + t.reservedCount >= t.quota })),
        }
      }),
    form: null,
    page: null,
    ads: [],
  }
}
