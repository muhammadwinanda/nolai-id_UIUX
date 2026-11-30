// Bentuk data dari API backend (../services, docs/API.md). Semua tanggal berupa string ISO (UTC).

export type EventType = 'fun_run' | 'road_race' | 'half_marathon' | 'marathon' | 'trail_run' | 'virtual_run'

export interface Region {
  id: number
  name: string
  type: 'city' | 'regency'
}

/** GET /events */
export interface EventSummary {
  id: string
  slug: string
  name: string
  tagline: string | null
  eventType: EventType
  startAt: string
  venue: string | null
  region: string | null
  organizer: string
  registrationCloseAt: string | null
  logoUrl: string | null
  bannerUrl: string | null
  primaryColor: string | null
  categories: string[]
  priceFrom: number | null
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'boolean'
  | 'nik'
  | 'blood_type'
  | 'jersey_size'
  | 'gender'
  | 'file'
  | 'heading'

export interface FormField {
  key: string
  label: string
  type: FieldType
  required: boolean
  placeholder: string | null
  helpText: string | null
  options: { value: string; label: string }[] | null
  validation: { min?: number; max?: number; minLength?: number; maxLength?: number; pattern?: string } | null
  categoryIds: string[] | null
}

export interface EventCategory {
  id: string
  code: string
  name: string
  distanceKm: number
  cutoffMinutes: number | null
  minAge: number | null
  maxAge: number | null
  remaining: number
  quota: number
  currentPrice: { priceTierId: string; name: string; price: number; endsAt: string | null } | null
  tiers: { name: string; price: number; startsAt: string | null; endsAt: string | null; soldOut: boolean }[]
}

/** GET /events/:slug */
export interface EventDetail {
  id: string
  slug: string
  name: string
  tagline: string | null
  description: string | null
  eventType: EventType
  startAt: string
  timezone: string
  venue: string | null
  venueAddress: string | null
  region: string | null
  status: 'draft' | 'published' | 'closed' | 'finished' | 'cancelled'
  registrationOpenAt: string | null
  registrationCloseAt: string | null
  registrationOpen: boolean
  /** Ditangguhkan Nolaid (mis. izin keramaian ditinjau ulang). */
  onHold: boolean
  /** Pengumuman publik dari Nolaid (penangguhan/pembatalan). */
  notice: string | null
  waitingRoom: boolean
  serviceFee: number
  maxParticipantsPerOrder: number
  paymentTimeoutMinutes: number
  racepackInfo: { items?: string[]; collectionSchedule?: { date: string; time: string; place: string }[]; notes?: string } | null
  organizer: { name: string; slug: string; logoUrl: string | null }
  branding: { logoUrl: string | null; bannerUrl: string | null; primaryColor: string; accentColor: string; theme: string | null; poweredBy: string | null }
  categories: EventCategory[]
  form: { id: string; version: number; fields: FormField[] } | null
  /** Halaman dari page builder (blok terbit). null = belum pernah diterbitkan → tata letak bawaan. */
  page?: { blocks: PublicBlock[] } | null
  /** Iklan sponsor yang sudah disetujui Nolaid. */
  ads?: PublicAd[]
}

export interface Quote {
  lines: { index: number; categoryId: string; priceTierId: string; tierName: string; unitPrice: number; discount: number }[]
  subtotal: number
  discountTotal: number
  serviceFeeTotal: number
  total: number
  promo: { id: string; code: string } | null
}

export interface RegisterResult {
  orderCode: string
  status: 'pending' | 'paid'
  total: number
  expiresAt: string
  payment: { provider: string; paymentUrl: string; token: string | null } | null
  pricing: Quote
}

export interface QueueState {
  enabled: boolean
  token?: string
  admitted?: boolean
  position?: number
  ahead?: number
  etaSeconds?: number
  pollAfterSeconds?: number
  pass?: string | null
  passExpiresAt?: string | null
  used?: boolean
}

export type OrderStatus = 'pending' | 'paid' | 'expired' | 'cancelled' | 'failed' | 'refunded'

/** GET /orders/:code?email= */
export interface OrderView {
  code: string
  status: OrderStatus
  event: { name: string; slug: string; startAt: string }
  subtotal: number
  discountTotal: number
  serviceFeeTotal: number
  total: number
  expiresAt: string
  paidAt: string | null
  paymentUrl: string | null
  participants: {
    name: string
    email: string
    category: string
    status: 'pending' | 'confirmed' | 'cancelled'
    bibNumber: string | null
    ticketCode: string | null
    unitPrice: number
    discount: number
  }[]
}

/** GET /tickets/:ticketCode */
export interface TicketView {
  name: string
  bibNumber: string
  status: 'confirmed'
  category: string
  event: string
  eventSlug: string
  startAt: string
  venue: string | null
  racepackCollectedAt: string | null
}

export interface User {
  id: string
  email: string
  fullName: string
  phone: string | null
  role: 'runner' | 'platform_admin'
}

export type OrganizerStatus = 'pending' | 'active' | 'suspended'

/** owner = akses penuh; member = akses dari grup (Tim & hak akses). */
export type MemberRole = 'owner' | 'member'

export interface Me extends User {
  organizers: { id: string; slug: string; name: string; status: OrganizerStatus; role: MemberRole }[]
  /** Akses panel admin Nolaid dari grup platform (kosong = tidak ada akses). superAdmin = memegang "Hak akses" penuh. */
  platform: { superAdmin: boolean; permissions: Permissions }
}

/* ------------------------------ Hak akses (gaya SIMGOS) ------------------------------ */

export type AccessAction = 'C' | 'R' | 'U' | 'D'
/** kode modul → aksi yang diizinkan, mis. { 'org.events': 'RU' } */
export type Permissions = Record<string, string>

/** GET …/access/modules — katalog modul (menu/fitur). `actions` = aksi yang dimiliki modul. */
export interface AccessModule {
  code: string
  scope: 'platform' | 'organizer'
  parentCode: string | null
  name: string
  description: string | null
  actions: string
  sortOrder: number
}

/** GET …/access/groups — grup (templat). Setiap baris modul punya id yang diberikan ke pengguna. */
export interface AccessGroup {
  id: string
  scope: 'platform' | 'organizer'
  name: string
  description: string | null
  builtin: boolean
  /** true = grup bersama (bawaan/buatan Nolaid), tidak bisa diubah penyelenggara */
  shared: boolean
  modules: { id: number; module: string; name: string; actions: string }[]
}

/** Satu baris pengguna_akses (GET …/access/members/:userId, GET /admin/access/users/:userId). */
export interface AccessGrant {
  id: number
  grantId: number
  groupId: string
  groupName: string
  module: string
  moduleName: string
  actions: string
  active: boolean
  grantedAt: string
}

/** GET /organizer/:id/members */
export interface TeamMember {
  userId: string
  fullName: string
  email: string
  role: MemberRole
  joinedAt: string
  /** null = pemilik (akses penuh) */
  permissions: Permissions | null
  /** Event yang dipegang ("ruangan akses"); null = semua event */
  events: string[] | null
  /** Grup yang dipegang anggota (kosong untuk pemilik). partial = hanya sebagian baris grup. */
  groups?: AccessGroupRef[]
}

export interface AccessGroupRef {
  id: string
  name: string
  partial: boolean
}

export type DocumentType = 'owner_id' | 'business_license' | 'deed' | 'tax_id' | 'bank_proof' | 'event_permit' | 'other'

/** GET /organizer/:id/documents — metadata saja; isi berkas terenkripsi dan hanya bisa dibuka admin Nolaid. */
export interface OrgDocument {
  id: string
  eventId: string | null
  event: string | null
  type: DocumentType
  fileName: string
  mimeType: string
  sizeBytes: number
  reviewStatus: 'pending' | 'accepted' | 'rejected'
  reviewNote: string | null
  reviewedAt: string | null
  uploadedBy: string | null
  createdAt: string
}

/** GET /admin/events */
export interface AdminEvent {
  id: string
  slug: string
  name: string
  status: 'draft' | 'published' | 'closed' | 'finished' | 'cancelled'
  startAt: string
  holdAt: string | null
  holdReason: string | null
  publicNotice: string | null
  organizer: { id: string; name: string; status: OrganizerStatus }
  paidOrders: number
}

/** POST /organizers */
export interface OrganizerApplication {
  name: string
  legalName?: string
  email: string
  phone?: string
  regionId?: number
}

/** GET /admin/organizers */
export interface AdminOrganizer {
  id: string
  slug: string
  name: string
  email: string
  phone: string | null
  status: OrganizerStatus
  region: string | null
  platformFeeType: 'percent' | 'flat'
  platformFeeValue: number
  createdAt: string
  owner: { fullName: string; email: string } | null
  eventCount: number
}

/** GET /admin/organizers/:id */
export interface AdminOrganizerDetail extends Omit<AdminOrganizer, 'owner' | 'eventCount'> {
  legalName: string | null
  logoUrl: string | null
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumberMasked: string | null
  members: { userId: string; fullName: string; email: string; phone: string | null; role: MemberRole; joinedAt: string }[]
  events: { id: string; name: string; slug: string; status: string; startAt: string }[]
  bankVerifiedAt: string | null
  bankUpdatedAt: string | null
  documents: OrgDocument[]
  missingDocuments: DocumentType[]
  history: { id: string; action: string; data: { note?: string | null; before?: Record<string, unknown>; after?: Record<string, unknown> } | null; createdAt: string; actor: string | null }[]
}

export interface OrganizerEvent {
  id: string
  slug: string
  name: string
  status: EventDetail['status']
  startAt: string
  region: string | null
  registered: number
  quota: number
  holdAt: string | null
  publicNotice: string | null
}

export interface EventStats {
  registered: number
  quota: number
  pendingOrders: number
  racepackCollected: number
  grossPaid: number
  serviceFee: number
  discount: number
  organizerNet: number
  categories: { id: string; code: string; quota: number; sold: number; reserved: number }[]
  jerseySizes: { size: string; count: number }[]
  dailyRegistrations: { day: string; count: number }[]
  daysToRace: number
}

export interface Participant {
  id: string
  bibNumber: string | null
  name: string
  email: string
  phone: string | null
  category: string
  tier: string
  status: 'pending' | 'confirmed' | 'cancelled'
  orderCode: string
  orderStatus: OrderStatus
  formData: Record<string, unknown>
  racepackCollectedAt: string | null
  createdAt: string
}

export interface WaitingRoomStats {
  enabled: boolean
  available: boolean
  joined: number
  admitPerMinute?: number
  passMinutes?: number
  startsAt?: string
  admitted?: number
  waiting?: number
}

/* ------------------------------ Page builder, media & iklan sponsor ------------------------------ */

export type BlockType = 'hero' | 'about' | 'categories' | 'racepack' | 'registration' | 'gallery' | 'video' | 'sponsors' | 'ad' | 'faq' | 'text'

interface BlockBase {
  /** id unik di halaman (dibuat di browser) */
  id: string
  visible: boolean
}

/** Satu blok halaman event (lihat services/src/pages/blocks.ts). */
export type PageBlock =
  | (BlockBase & { type: 'hero'; layout: 'image' | 'split' | 'minimal'; imageMediaId?: string | null; subtitle?: string; ctaLabel?: string })
  | (BlockBase & { type: 'about'; heading?: string; body: string })
  | (BlockBase & { type: 'categories'; heading?: string; style: 'cards' | 'table' })
  | (BlockBase & { type: 'racepack'; heading?: string })
  | (BlockBase & { type: 'registration'; heading?: string })
  | (BlockBase & { type: 'gallery'; heading?: string; mediaIds: string[] })
  | (BlockBase & { type: 'video'; heading?: string; youtube: string; caption?: string })
  | (BlockBase & { type: 'sponsors'; heading?: string; style: 'grid' | 'carousel' })
  | (BlockBase & { type: 'ad'; adId: string })
  | (BlockBase & { type: 'faq'; heading?: string; items: { q: string; a: string }[] })
  | (BlockBase & { type: 'text'; heading?: string; body: string; tone: 'plain' | 'info' | 'warning' })

export type MediaRef = { kind: 'image'; url: string; name: string } | { kind: 'youtube'; youtubeId: string; name: string }
export type MediaItem = MediaRef & { id: string; sizeBytes?: number | null; createdAt?: string }

export interface PublicAd {
  id: string
  title: string
  sponsorName: string | null
  linkUrl: string | null
  media: MediaRef
}

export type AdStatus = 'pending' | 'approved' | 'rejected' | 'taken_down'

export interface OrganizerAd extends PublicAd {
  mediaId: string
  status: AdStatus
  reviewNote: string | null
  reviewedAt: string | null
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface AdForReview extends OrganizerAd {
  event: { id: string; name: string; slug: string }
  organizer: { id: string; name: string }
}

/** Blok siap tampil: media & iklan sudah diselesaikan (server untuk halaman publik, browser untuk pratinjau). */
export type PublicBlock = PageBlock & {
  imageUrl?: string | null
  images?: { id: string; url: string }[]
  ad?: PublicAd & { status?: AdStatus }
}

/** GET /organizer/:id/events/:eventId/page */
export interface EventPageState {
  draft: PageBlock[]
  published: PageBlock[] | null
  publishedAt: string | null
  updatedAt: string | null
  isDefault: boolean
  hasUnpublishedChanges: boolean
}
