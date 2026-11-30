import { Link } from 'react-router'
import { CalendarDays, MapPin } from 'lucide-react'
import { Badge } from '@/components/ui'
import { coverStyle, rupiah, tanggal } from '@/lib/format'
import type { EventSummary } from '@/lib/types'

export function EventCard({ event }: { event: EventSummary }) {
  const closed = event.registrationCloseAt != null && new Date(event.registrationCloseAt) <= new Date()
  return (
    <Link
      to={`/event/${event.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-surface shadow-soft ring-1 ring-line/70 transition hover:-translate-y-1 hover:ring-brand-200"
    >
      {/* Sampul: banner / warna white-label penyelenggara */}
      <div className="relative h-40 p-5 text-white" style={coverStyle(event.primaryColor, event.bannerUrl)}>
        <div className="absolute top-5 right-5 rounded-xl bg-white/95 px-3 py-1.5 text-center text-ink">
          <p className="text-xl leading-none font-extrabold">{tanggal(event.startAt, { day: 'numeric' })}</p>
          <p className="text-[11px] font-bold uppercase">{tanggal(event.startAt, { month: 'short' })}</p>
        </div>
        <div className="flex max-w-[70%] flex-wrap gap-1.5">
          {event.categories.map((c) => (
            <span key={c} className="rounded-md bg-white/20 px-2 py-0.5 text-xs font-bold backdrop-blur">
              {c}
            </span>
          ))}
        </div>
        <p className="display absolute bottom-4 left-5 max-w-[80%] text-2xl leading-tight">{event.name}</p>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-col gap-1.5 text-sm text-muted">
          <span className="flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0" /> {tanggal(event.startAt, { dateStyle: 'full' })}
          </span>
          <span className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0" /> {[event.venue, event.region].filter(Boolean).join(', ') || 'Lokasi menyusul'}
          </span>
        </div>
        <div className="mt-auto flex items-end justify-between border-t border-dashed border-line pt-4">
          <div>
            <p className="text-xs text-muted">Mulai dari</p>
            <p className="text-lg font-extrabold text-brand-600">{event.priceFrom != null ? rupiah(event.priceFrom) : '—'}</p>
          </div>
          {closed ? <Badge>Pendaftaran ditutup</Badge> : <Badge tone="success">Pendaftaran dibuka</Badge>}
        </div>
      </div>
    </Link>
  )
}
