import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { Lock } from 'lucide-react'
import { Badge, Card, CardTitle } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/States'
import { CategoriesBlock, EventBlocks, HeroBlock, ImportantInfo, RacepackBlock, SponsorsBlock } from '@/components/eventpage/EventBlocks'
import { RegistrationForm } from '@/components/registration/RegistrationForm'
import { useQueue } from '@/components/registration/useQueue'
import { WaitingRoom } from '@/components/registration/WaitingRoom'
import { api, ApiError } from '@/lib/api'
import { brandVars } from '@/lib/brand'
import { jam, sisaWaktu, tanggal } from '@/lib/format'
import type { EventDetail as EventData } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import NotFound from './NotFound'

export default function EventDetail() {
  const { slug = '' } = useParams()
  const { data: event, error, loading, reload } = useApi(`event:${slug}`, (signal) => api<EventData>(`/events/${slug}`, { signal }))

  // Sisa kuota diperbarui berkala (cache server ±10 dtk, jadi murah)
  useEffect(() => {
    const t = setInterval(reload, 20_000)
    return () => clearInterval(t)
  }, [reload])

  if (error instanceof ApiError && error.status === 404) return <NotFound />
  if (!event) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-10">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_420px]" aria-busy={loading}>
            <div className="flex flex-col gap-4">
              <Skeleton className="h-56" />
              <Skeleton className="h-40" />
            </div>
            <Skeleton className="h-96" />
          </div>
        )}
      </main>
    )
  }
  return <EventPage event={event} reload={reload} />
}

function EventPage({ event, reload }: { event: EventData; reload: () => void }) {
  const b = event.branding
  const allSoldOut = event.categories.length > 0 && event.categories.every((c) => c.remaining <= 0)
  const notYet = !event.registrationOpen && event.registrationOpenAt != null && new Date(event.registrationOpenAt) > new Date()
  const queue = useQueue(event.slug, event.waitingRoom)
  const ads = event.ads ?? []

  const registration =
    event.status === 'cancelled' ? (
      <ClosedCard title="Event dibatalkan" text={event.notice ?? 'Event ini dibatalkan. Informasi pengembalian dana dikirim ke email pendaftar.'} />
    ) : event.onHold ? (
      <ClosedCard title="Pendaftaran ditangguhkan" text={event.notice ?? 'Pendaftaran dihentikan sementara oleh Nolaid. Pantau halaman ini untuk informasi terbaru.'} />
    ) : event.status === 'finished' ? (
      <ClosedCard title="Event sudah selesai" text="Lihat hasil lomba di halaman hasil." />
    ) : allSoldOut ? (
      <ClosedCard title="Kuota habis" text="Semua slot sudah terisi. Pantau halaman ini — slot dari pesanan yang tidak dibayar bisa terbuka kembali." />
    ) : notYet ? (
      <OpensSoon at={event.registrationOpenAt!} tz={event.timezone} waitingRoom={event.waitingRoom} onOpen={reload} />
    ) : !event.registrationOpen ? (
      <ClosedCard title="Pendaftaran ditutup" text="Pendaftaran untuk event ini sudah tidak dibuka." />
    ) : !queue.canRegister ? (
      <WaitingRoom queue={queue} eventName={event.name} />
    ) : (
      <RegistrationForm
        event={event}
        queuePass={queue.pass}
        passExpiresAt={queue.passExpiresAt}
        onQueueReset={queue.reset}
        onRegistered={queue.finish}
        onEventChanged={reload}
      />
    )

  // Halaman dari page builder (sudah diterbitkan penyelenggara)
  if (event.page) return <EventBlocks event={event} blocks={event.page.blocks} ads={ads} registration={registration} />

  // Tata letak bawaan
  return (
    <main style={brandVars(b.primaryColor, b.accentColor)}>
      <HeroBlock event={event} block={{ id: 'default', type: 'hero', layout: 'image', visible: true }} />
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-6">
          <CategoriesBlock event={event} />
          {event.description && (
            <Card>
              <CardTitle>Tentang event</CardTitle>
              <p className="mt-3 text-sm whitespace-pre-line text-muted">{event.description}</p>
            </Card>
          )}
          <RacepackBlock event={event} />
          {ads.length > 0 && <SponsorsBlock ads={ads} />}
          <ImportantInfo event={event} />
        </div>

        {/* Pendaftaran */}
        <aside id="daftar" className="order-first lg:sticky lg:top-24 lg:order-none lg:self-start">
          {registration}
        </aside>
      </div>
    </main>
  )
}

function ClosedCard({ title, text }: { title: string; text: string }) {
  return (
    <Card className="flex flex-col gap-3">
      <span className="grid size-12 place-items-center rounded-2xl bg-ink/5 text-muted">
        <Lock className="size-6" />
      </span>
      <p className="display text-2xl">{title}</p>
      <p className="text-sm text-muted">{text}</p>
    </Card>
  )
}

/** Hitung mundur ke jam buka; saat waktunya tiba halaman dimuat ulang otomatis. */
function OpensSoon({ at, tz, waitingRoom, onOpen }: { at: string; tz: string; waitingRoom: boolean; onOpen: () => void }) {
  const [left, setLeft] = useState(() => (new Date(at).getTime() - Date.now()) / 1000)
  useEffect(() => {
    const t = setInterval(() => {
      const s = (new Date(at).getTime() - Date.now()) / 1000
      setLeft(s)
      if (s <= 0) {
        clearInterval(t)
        onOpen()
      }
    }, 1000)
    return () => clearInterval(t)
  }, [at, onOpen])
  return (
    <Card className="flex flex-col gap-3">
      <Badge tone="accent" className="self-start">
        Segera dibuka
      </Badge>
      <p className="display text-2xl">Pendaftaran dibuka {tanggal(at, { day: 'numeric', month: 'long' }, tz)}</p>
      <p className="text-sm text-muted">pukul {jam(at, tz)}</p>
      <p className="display text-4xl text-brand-600 tabular-nums">{sisaWaktu(Math.max(left, 0))}</p>
      {waitingRoom && <p className="text-sm text-muted">Event ini memakai ruang tunggu. Saat dibuka, ambil nomor antrean — pendaftar masuk bergiliran sesuai urutan.</p>}
    </Card>
  )
}
