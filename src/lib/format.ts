import type { EventType } from './types'

/** Semua waktu dari API dalam UTC; ditampilkan dalam WITA (zona acara Kalsel). */
export const TZ = 'Asia/Makassar'

export const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)

export const tanggal = (iso: string, opts: Intl.DateTimeFormatOptions = { dateStyle: 'long' }, timeZone = TZ) =>
  new Intl.DateTimeFormat('id-ID', { timeZone, ...opts }).format(new Date(iso))

/** "19.00 WITA" */
export const jam = (iso: string, timeZone = TZ) =>
  `${new Intl.DateTimeFormat('id-ID', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso))} ${zoneLabel(timeZone)}`

export const zoneLabel = (tz: string) => ({ 'Asia/Jakarta': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' })[tz] ?? ''

/** 210 → "3 jam 30 menit" */
export function durasi(minutes: number | null | undefined) {
  if (!minutes) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h} jam`, m && `${m} menit`].filter(Boolean).join(' ')
}

/** 95 → "1 menit 35 detik" */
export function sisaWaktu(seconds: number) {
  if (seconds <= 0) return 'sebentar lagi'
  if (seconds < 60) return `${Math.ceil(seconds)} detik`
  const m = Math.floor(seconds / 60)
  if (m < 60) return `${m} menit${seconds % 60 >= 1 && m < 5 ? ` ${Math.round(seconds % 60)} detik` : ''}`
  return `${Math.floor(m / 60)} jam ${m % 60} menit`
}

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  fun_run: 'Fun run',
  road_race: 'Road race',
  half_marathon: 'Half marathon',
  marathon: 'Marathon',
  trail_run: 'Trail run',
  virtual_run: 'Virtual run',
}

/** Gaya sampul: banner bila ada, selain itu gradien dari warna utama white-label. */
export function coverStyle(primary: string | null | undefined, banner?: string | null) {
  const c = primary || '#1f4fd0'
  return {
    backgroundImage: banner
      ? `linear-gradient(180deg, rgb(15 29 76 / 0.15), rgb(15 29 76 / 0.75)), url("${banner}")`
      : `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 45%, #0f1d4c))`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  }
}
