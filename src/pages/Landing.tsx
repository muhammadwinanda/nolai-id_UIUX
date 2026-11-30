import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  CreditCard,
  Flag,
  Medal,
  QrCode,
  Search,
  Shirt,
  Ticket,
  Users,
} from 'lucide-react'
import { BibTicket } from '@/components/BibTicket'
import { EventCard } from '@/components/EventCard'
import { Badge, Button, Card, CardDescription, CardTitle } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/States'
import { api } from '@/lib/api'
import type { EventSummary } from '@/lib/types'
import { useApi } from '@/lib/useApi'

const forRunners = [
  { icon: Search, title: 'Temukan event', desc: 'Cari event lari berdasarkan kota, tanggal, dan jarak.' },
  { icon: CreditCard, title: 'Daftar & bayar online', desc: 'Pilih kategori, isi data, bayar lewat transfer, VA, atau e-wallet.' },
  { icon: Ticket, title: 'E-ticket & BIB', desc: 'Tiket dengan kode QR langsung masuk ke akun dan email.' },
  { icon: Medal, title: 'Hasil & sertifikat', desc: 'Lihat catatan waktu dan unduh sertifikat finisher.' },
]

const forOrganizers = [
  { icon: ClipboardList, title: 'Kelola kategori & kuota', desc: 'Atur jarak, harga, kuota, dan batas waktu pendaftaran.' },
  { icon: Users, title: 'Data peserta rapi', desc: 'Ukuran jersey, kontak darurat, dan status bayar dalam satu tabel.' },
  { icon: QrCode, title: 'Check-in race pack', desc: 'Pindai QR peserta saat pengambilan race pack.' },
  { icon: Shirt, title: 'Rekap logistik', desc: 'Jumlah jersey per ukuran dan medali siap dipesan.' },
]

const steps = [
  { icon: Search, title: 'Pilih event', desc: 'Cari event dan kategori jarak yang cocok.' },
  { icon: CreditCard, title: 'Daftar & bayar', desc: 'Isi data pelari lalu selesaikan pembayaran.' },
  { icon: Ticket, title: 'Ambil race pack', desc: 'Tunjukkan QR e-ticket di lokasi pengambilan.' },
  { icon: Flag, title: 'Lari!', desc: 'Sampai jumpa di garis start.' },
]

export default function Landing() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const events = useApi('events:home', (signal) => api<EventSummary[]>('/events', { signal }))
  const list = events.data ?? []
  const regions = new Set(list.map((e) => e.region).filter(Boolean)).size

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        {/* Pita biru & oranye seperti materi brand */}
        <svg
          className="pointer-events-none absolute -top-24 -left-24 hidden h-[420px] w-[720px] lg:block"
          viewBox="0 0 720 420"
          fill="none"
          aria-hidden
        >
          <path d="M-20 300 C 160 120, 360 40, 720 -10 L 720 -60 C 340 -10, 120 60, -20 200 Z" fill="var(--color-brand-600)" opacity=".9" />
          <path d="M-20 340 C 180 150, 380 60, 720 20 L 720 4 C 360 40, 160 130, -20 310 Z" fill="var(--color-accent-500)" />
        </svg>
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 lg:grid-cols-[1.15fr_1fr] lg:pt-28">
          <div>
            <Badge tone="brand" className="mb-6 px-3 py-1">
              <BadgeCheck className="size-3.5" /> Platform pendaftaran & tiket event lari
            </Badge>
            <h1 className="display text-5xl leading-[1.02] text-ink sm:text-7xl">
              Every Event
              <br />
              <span className="text-brand-600">Starts </span>
              <span className="text-accent-500">Here.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted">
              Daftar event lari favoritmu dalam hitungan menit. Untuk penyelenggara, kelola peserta,
              pembayaran, hingga race pack di satu tempat.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                navigate(q.trim() ? `/event?q=${encodeURIComponent(q.trim())}` : '/event')
              }}
              className="mt-8 flex max-w-lg items-center gap-2 rounded-2xl bg-surface p-2 shadow-soft ring-1 ring-line"
            >
              <Search className="ml-2 size-5 shrink-0 text-muted" />
              <input
                type="search"
                aria-label="Cari event"
                placeholder="Cari event, tempat, atau kota"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="h-11 min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
              />
              <Button type="submit">Cari</Button>
            </form>

            <dl className="mt-8 flex gap-8">
              {[
                [events.data ? String(list.length) : '–', 'event dibuka'],
                [events.data ? String(regions) : '–', 'kab/kota'],
                ['1', 'pintu pembayaran'],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="display text-3xl text-ink">{v}</dt>
                  <dd className="text-sm text-muted">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-8 -z-10 rounded-full bg-brand-200/50 blur-3xl" />
            <div className="speed-lines absolute top-24 -left-24 hidden h-5 w-28 lg:block" />
            <BibTicket
              number="1024"
              name="Muhammad Winanda"
              event="Nolai City Run 2026"
              category="10K"
              date="13 Des 2026 · 19:00"
              className="sm:rotate-2"
            />
          </div>
        </div>
      </section>

      {/* Event mendatang */}
      <section id="event" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold tracking-wider text-accent-500 uppercase">Event mendatang</p>
            <h2 className="display mt-1 text-4xl">Pilih garis start-mu</h2>
          </div>
          <Link to="/event" className="text-sm font-bold text-brand-600 hover:underline">
            Lihat semua event →
          </Link>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.error && !events.data ? (
            <ErrorState className="md:col-span-2 lg:col-span-3" error={events.error} onRetry={events.reload} />
          ) : !events.data ? (
            [0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)
          ) : list.length ? (
            list.slice(0, 6).map((e) => <EventCard key={e.slug} event={e} />)
          ) : (
            <p className="text-muted md:col-span-2 lg:col-span-3">Belum ada event yang dibuka. Nantikan event berikutnya!</p>
          )}
        </div>
      </section>

      {/* Fitur */}
      <section id="fitur" className="mx-auto grid max-w-6xl scroll-mt-20 gap-10 px-5 py-16 lg:grid-cols-2">
        {[
          { label: 'Untuk pelari', items: forRunners, tone: 'bg-brand-50 text-brand-600' },
          { label: 'Untuk penyelenggara', items: forOrganizers, tone: 'bg-accent-50 text-accent-600' },
        ].map((group) => (
          <div key={group.label}>
            <h2 className="display text-3xl">{group.label}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {group.items.map(({ icon: Icon, title, desc }) => (
                <Card key={title} className="p-5">
                  <div className={`mb-4 grid size-10 place-items-center rounded-xl ${group.tone}`}>
                    <Icon className="size-5" />
                  </div>
                  <CardTitle>{title}</CardTitle>
                  <CardDescription>{desc}</CardDescription>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Cara kerja */}
      <section id="cara-kerja" className="relative scroll-mt-20 overflow-hidden bg-brand-900 text-white">
        <div className="absolute -right-20 -bottom-24 h-64 w-[600px] -rotate-12 rounded-full bg-brand-600/40 blur-2xl" />
        <div className="relative mx-auto max-w-6xl px-5 py-20">
          <h2 className="display text-4xl">
            Dari daftar sampai <span className="text-accent-400">finish</span>
          </h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-4">
            {steps.map(({ icon: Icon, title, desc }, i) => (
              <li key={title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-white/10">
                    <Icon className="size-5 text-accent-400" />
                  </span>
                  <span className="font-mono text-sm text-white/50">0{i + 1}</span>
                </div>
                <p className="mt-4 text-xl font-bold">{title}</p>
                <p className="mt-1 text-white/65">{desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA penyelenggara */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="relative overflow-hidden rounded-3xl bg-accent-500 px-8 py-12 text-white sm:px-12">
          <div className="absolute -top-10 -right-10 size-56 rounded-full bg-white/10" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="display text-3xl sm:text-4xl">Punya event lari?</h2>
              <p className="mt-2 max-w-md text-white/85">
                Buka pendaftaran online, terima pembayaran, dan pantau peserta secara langsung.
              </p>
            </div>
            <Link to="/masuk">
              <Button variant="dark" size="lg">
                Daftarkan event <ArrowRight className="size-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
