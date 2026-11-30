import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, ArrowLeft, CalendarDays, ChevronDown, Clock, ExternalLink, Info, MapPin, Package, Play, Timer, Users } from 'lucide-react'
import { Card, CardTitle } from '@/components/ui'
import { brandVars } from '@/lib/brand'
import { cn } from '@/lib/cn'
import { coverStyle, durasi, EVENT_TYPE_LABEL, jam, rupiah, tanggal } from '@/lib/format'
import { mediaSrc, youtubeEmbed, youtubeThumb } from '@/lib/media'
import type { EventDetail, PublicAd, PublicBlock } from '@/lib/types'

interface Props {
  event: EventDetail
  blocks: PublicBlock[]
  ads: PublicAd[]
  /** Isi blok Formulir pendaftaran (formulir, ruang tunggu, atau kartu "ditutup"). */
  registration: ReactNode
  /** Pratinjau di dasbor: tautan tidak aktif, iklan yang belum disetujui diberi tanda. */
  preview?: boolean
}

/**
 * Halaman event dari page builder. Data event (nama, tanggal, kategori, harga, race pack, formulir)
 * selalu dari event itu sendiri; blok hanya menentukan urutan, tampilan, teks, dan media.
 */
export function EventBlocks({ event, blocks, ads, registration, preview }: Props) {
  const visible = blocks.filter((b) => b.visible)
  const hero = visible.find((b) => b.type === 'hero')
  const rest = visible.filter((b) => b.type !== 'hero')
  return (
    <main style={brandVars(event.branding.primaryColor, event.branding.accentColor)} className="bg-paper">
      {hero ? <HeroBlock event={event} block={hero} preview={preview} /> : <HeroBlock event={event} block={{ id: 'auto', type: 'hero', layout: 'minimal', visible: true }} preview={preview} />}
      <div className="mx-auto flex max-w-4xl flex-col gap-8 px-5 py-10">
        {rest.map((b) => (
          <BlockView key={b.id} event={event} block={b} ads={ads} registration={registration} preview={preview} />
        ))}
        <ImportantInfo event={event} />
      </div>
    </main>
  )
}

function BlockView({ event, block: b, ads, registration, preview }: { event: EventDetail; block: PublicBlock; ads: PublicAd[]; registration: ReactNode; preview?: boolean }) {
  switch (b.type) {
    case 'about':
      return b.body ? (
        <Card>
          <CardTitle>{b.heading || 'Tentang event'}</CardTitle>
          <p className="mt-3 text-sm whitespace-pre-line text-muted">{b.body}</p>
        </Card>
      ) : null
    case 'categories':
      return <CategoriesBlock event={event} heading={b.heading} style={b.style} />
    case 'racepack':
      return <RacepackBlock event={event} heading={b.heading} />
    case 'registration':
      return (
        <section id="daftar" className="scroll-mt-24">
          <h2 className="display mb-4 text-center text-3xl">{b.heading || 'Daftar sekarang'}</h2>
          <div className="mx-auto w-full max-w-xl">{registration}</div>
        </section>
      )
    case 'gallery':
      return b.images?.length ? (
        <section>
          {b.heading && <h2 className="display mb-4 text-2xl">{b.heading}</h2>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {b.images.map((img) => (
              <a key={img.id} href={preview ? undefined : mediaSrc(img.url)} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-2xl bg-line">
                <img src={mediaSrc(img.url)} alt="" loading="lazy" className="aspect-square w-full object-cover transition group-hover:scale-105" />
              </a>
            ))}
          </div>
        </section>
      ) : null
    case 'video':
      return b.youtube ? (
        <section>
          {b.heading && <h2 className="display mb-4 text-2xl">{b.heading}</h2>}
          <YouTube id={b.youtube} title={b.heading || event.name} />
          {b.caption && <p className="mt-2 text-sm text-muted">{b.caption}</p>}
        </section>
      ) : null
    case 'sponsors':
      return ads.length ? <SponsorsBlock ads={ads} heading={b.heading} style={b.style} preview={preview} /> : preview ? <PreviewNote text="Blok Sponsor tampil setelah ada iklan yang disetujui Nolaid." /> : null
    case 'ad':
      return b.ad ? <AdBanner ad={b.ad} preview={preview} /> : preview ? <PreviewNote text="Iklan ini belum disetujui Nolaid, jadi belum tampil untuk pengunjung." /> : null
    case 'faq':
      return b.items.length ? (
        <section>
          <h2 className="display mb-4 text-2xl">{b.heading || 'Pertanyaan umum'}</h2>
          <div className="flex flex-col gap-2">
            {b.items.map((it, i) => (
              <details key={i} className="group rounded-2xl bg-surface p-4 ring-1 ring-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                  {it.q}
                  <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-sm whitespace-pre-line text-muted">{it.a}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null
    case 'text':
      return b.body || b.heading ? (
        <div
          className={cn(
            'flex gap-3 rounded-2xl p-5',
            b.tone === 'info' && 'bg-brand-50 text-ink',
            b.tone === 'warning' && 'bg-warning/10 text-ink',
            b.tone === 'plain' && 'bg-surface ring-1 ring-line',
          )}
        >
          {b.tone === 'info' && <Info className="mt-0.5 size-5 shrink-0 text-brand-600" />}
          {b.tone === 'warning' && <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />}
          <div>
            {b.heading && <p className="font-bold">{b.heading}</p>}
            {b.body && <p className="mt-1 text-sm whitespace-pre-line text-muted">{b.body}</p>}
          </div>
        </div>
      ) : null
    default:
      return null
  }
}

/* ------------------------------ Hero ------------------------------ */

export function HeroBlock({ event, block, preview }: { event: EventDetail; block: Extract<PublicBlock, { type: 'hero' }>; preview?: boolean }) {
  const br = event.branding
  const image = block.imageUrl ? mediaSrc(block.imageUrl) : br.bannerUrl
  const logo = br.logoUrl ?? event.organizer.logoUrl
  const subtitle = block.subtitle || event.tagline
  const cta = block.ctaLabel || 'Daftar sekarang'
  const dark = block.layout !== 'minimal'

  const meta = (
    <div className={cn('mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium', !dark && 'text-muted')}>
      <span className="flex items-center gap-2">
        <CalendarDays className="size-4" />
        {tanggal(event.startAt, { dateStyle: 'full' }, event.timezone)}
      </span>
      <span className="flex items-center gap-2">
        <Clock className="size-4" />
        Start {jam(event.startAt, event.timezone)}
      </span>
      {(event.venue || event.region) && (
        <span className="flex items-center gap-2">
          <MapPin className="size-4" />
          {[event.venue, event.region].filter(Boolean).join(', ')}
        </span>
      )}
    </div>
  )
  const text = (
    <>
      <div className="flex flex-wrap gap-2">
        <span className={cn('rounded-md px-2.5 py-1 text-sm font-bold', dark ? 'bg-white/90 text-ink' : 'bg-brand-50 text-brand-700')}>{EVENT_TYPE_LABEL[event.eventType]}</span>
        {event.categories.map((c) => (
          <span key={c.id} className={cn('rounded-md px-2.5 py-1 text-sm font-bold', dark ? 'bg-white/20' : 'bg-ink/5')}>
            {c.code}
          </span>
        ))}
      </div>
      <h1 className="display mt-4 text-4xl sm:text-6xl">{event.name}</h1>
      {subtitle && <p className={cn('mt-2 text-lg', dark ? 'text-white/80' : 'text-muted')}>{subtitle}</p>}
      {meta}
      <a
        href={preview ? undefined : '#daftar'}
        className={cn('mt-8 inline-flex h-12 items-center rounded-full px-7 font-bold shadow-sm transition', dark ? 'bg-accent-500 text-white hover:bg-accent-600' : 'bg-brand-600 text-white hover:bg-brand-700')}
      >
        {cta}
      </a>
    </>
  )
  const top = (
    <div className="flex items-center justify-between gap-4">
      {preview ? (
        <span className={cn('inline-flex items-center gap-1.5 text-sm font-semibold', dark ? 'text-white/80' : 'text-muted')}>
          <ArrowLeft className="size-4" /> Semua event
        </span>
      ) : (
        <Link to="/event" className={cn('inline-flex items-center gap-1.5 text-sm font-semibold', dark ? 'text-white/80 hover:text-white' : 'text-muted hover:text-ink')}>
          <ArrowLeft className="size-4" /> Semua event
        </Link>
      )}
      {logo && <img src={logo} alt={event.organizer.name} className="h-10 max-w-36 rounded-lg bg-white/90 object-contain p-1" />}
    </div>
  )

  if (block.layout === 'split') {
    return (
      <section className="text-white" style={coverStyle(br.primaryColor, null)}>
        <div className="mx-auto max-w-6xl px-5 pt-8 pb-12">
          {top}
          <div className="mt-8 grid items-center gap-8 lg:grid-cols-2">
            <div>{text}</div>
            {image ? (
              <img src={image} alt="" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-xl ring-4 ring-white/20" />
            ) : (
              <div className="grid aspect-[4/3] place-items-center rounded-3xl bg-white/10 text-sm text-white/60">Foto utama</div>
            )}
          </div>
        </div>
      </section>
    )
  }
  if (block.layout === 'minimal') {
    return (
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-4xl px-5 pt-8 pb-12">
          {top}
          <div className="mt-8">{text}</div>
        </div>
      </section>
    )
  }
  return (
    <section className="text-white" style={coverStyle(br.primaryColor, image)}>
      <div className="mx-auto max-w-6xl px-5 pt-8 pb-16">
        {top}
        <div className="mt-10 max-w-3xl">{text}</div>
      </div>
    </section>
  )
}

/* ------------------------------ Kategori & race pack ------------------------------ */

export function CategoriesBlock({ event, heading, style = 'cards' }: { event: EventDetail; heading?: string; style?: 'cards' | 'table' }) {
  if (!event.categories.length) return null
  if (style === 'table') {
    return (
      <Card className="overflow-hidden p-0">
        <div className="p-6 pb-3">
          <CardTitle>{heading || 'Kategori & harga'}</CardTitle>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-paper text-left text-xs text-muted uppercase">
              <tr>
                <th className="px-6 py-2">Kategori</th>
                <th className="px-3 py-2">Harga</th>
                <th className="px-3 py-2">Cut-off</th>
                <th className="px-6 py-2 text-right">Sisa slot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {event.categories.map((c) => (
                <tr key={c.id}>
                  <td className="px-6 py-3 font-semibold">
                    {c.code} · {c.name}
                  </td>
                  <td className="px-3 py-3 font-semibold text-brand-600">{c.currentPrice ? rupiah(c.currentPrice.price) : '—'}</td>
                  <td className="px-3 py-3 text-muted">{durasi(c.cutoffMinutes) ?? '—'}</td>
                  <td className="px-6 py-3 text-right text-muted">{c.remaining > 0 ? c.remaining.toLocaleString('id-ID') : 'Habis'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    )
  }
  return (
    <Card>
      <CardTitle>{heading || 'Kategori lomba'}</CardTitle>
      <div className="mt-4 divide-y divide-line">
        {event.categories.map((c) => {
          const pct = c.quota ? Math.round(((c.quota - c.remaining) / c.quota) * 100) : 100
          return (
            <div key={c.id} className="flex flex-col gap-3 py-4">
              <div className="flex flex-wrap items-center gap-4">
                <span className="display grid size-14 shrink-0 place-items-center rounded-xl bg-brand-50 text-lg text-brand-600">{c.code}</span>
                <div className="min-w-40 flex-1">
                  <p className="font-bold">
                    {c.name}
                    {c.currentPrice && <span className="ml-2 text-brand-600">{rupiah(c.currentPrice.price)}</span>}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                    {durasi(c.cutoffMinutes) && (
                      <span className="flex items-center gap-1">
                        <Timer className="size-3.5" />
                        Cut-off {durasi(c.cutoffMinutes)}
                      </span>
                    )}
                    {(c.minAge != null || c.maxAge != null) && (
                      <span className="flex items-center gap-1">
                        <Users className="size-3.5" />
                        {c.minAge != null && c.maxAge != null ? `Usia ${c.minAge}–${c.maxAge}` : c.minAge != null ? `Min. ${c.minAge} tahun` : `Maks. ${c.maxAge} tahun`}
                      </span>
                    )}
                  </p>
                </div>
                <div className="w-40">
                  <div className="h-2 overflow-hidden rounded-full bg-line">
                    <div className={cn('h-full rounded-full', pct > 85 ? 'bg-accent-500' : 'bg-brand-600')} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted">{c.remaining > 0 ? `Sisa ${c.remaining.toLocaleString('id-ID')} dari ${c.quota.toLocaleString('id-ID')} slot` : 'Kuota habis'}</p>
                </div>
              </div>
              {c.tiers.length > 1 && (
                <div className="flex flex-wrap gap-2 sm:pl-18">
                  {c.tiers.map((t) => {
                    const current = c.currentPrice?.name === t.name
                    const over = t.soldOut || (t.endsAt != null && new Date(t.endsAt) <= new Date())
                    return (
                      <span key={t.name} className={cn('rounded-lg px-2.5 py-1 text-xs font-semibold ring-1', current ? 'bg-brand-600 text-white ring-brand-600' : over ? 'text-muted line-through ring-line' : 'ring-line')}>
                        {t.name} · {rupiah(t.price)}
                        {current && t.endsAt && ` · s.d. ${tanggal(t.endsAt, { day: 'numeric', month: 'short' })}`}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export function RacepackBlock({ event, heading }: { event: EventDetail; heading?: string }) {
  const r = event.racepackInfo
  if (!r || !(r.items?.length || r.collectionSchedule?.length)) return null
  return (
    <Card>
      <CardTitle className="flex items-center gap-2">
        <Package className="size-4" />
        {heading || 'Race pack'}
      </CardTitle>
      {!!r.items?.length && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {r.items.map((x) => (
            <li key={x} className="rounded-xl bg-paper px-4 py-3 text-sm font-semibold">
              {x}
            </li>
          ))}
        </ul>
      )}
      {!!r.collectionSchedule?.length && (
        <div className="mt-4 text-sm">
          <p className="font-semibold">Jadwal pengambilan</p>
          <ul className="mt-2 space-y-1 text-muted">
            {r.collectionSchedule.map((s, i) => (
              <li key={i}>
                {s.date} · {s.time} — {s.place}
              </li>
            ))}
          </ul>
        </div>
      )}
      {r.notes && <p className="mt-3 text-sm text-muted">{r.notes}</p>}
    </Card>
  )
}

export function ImportantInfo({ event }: { event: EventDetail }) {
  return (
    <Card>
      <CardTitle>Informasi penting</CardTitle>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
        {event.registrationCloseAt && <li>Pendaftaran ditutup {tanggal(event.registrationCloseAt, { dateStyle: 'long', timeStyle: 'short' }, event.timezone)} atau saat kuota habis.</li>}
        <li>Pembayaran diproses satu pintu oleh Nolaid dan harus selesai dalam {event.paymentTimeoutMinutes} menit setelah mendaftar.</li>
        <li>Pengambilan race pack wajib menunjukkan QR e-ticket dan kartu identitas.</li>
        {event.venueAddress && <li>Alamat: {event.venueAddress}</li>}
        <li>Penyelenggara: {event.organizer.name}.</li>
      </ul>
      {event.branding.poweredBy && <p className="mt-4 text-xs font-semibold text-muted">{event.branding.poweredBy}</p>}
    </Card>
  )
}

/* ------------------------------ Media: YouTube, sponsor, iklan ------------------------------ */

/** Video YouTube: thumbnail dulu, iframe baru dimuat saat diklik (ringan saat war tiket). */
export function YouTube({ id, title }: { id: string; title: string }) {
  const [play, setPlay] = useState(false)
  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-ink">
      {play ? (
        <iframe
          src={youtubeEmbed(id, true)}
          title={title}
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlay(true)} className="group absolute inset-0" aria-label={`Putar video: ${title}`}>
          <img src={youtubeThumb(id)} alt="" loading="lazy" className="size-full object-cover opacity-90 transition group-hover:opacity-100" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-16 place-items-center rounded-full bg-accent-500 text-white shadow-lg transition group-hover:scale-110">
              <Play className="ml-1 size-7 fill-current" />
            </span>
          </span>
        </button>
      )}
    </div>
  )
}

function SponsorLink({ ad, preview, className, children }: { ad: PublicAd; preview?: boolean; className?: string; children: ReactNode }) {
  if (!ad.linkUrl || preview) return <div className={className}>{children}</div>
  return (
    <a href={ad.linkUrl} target="_blank" rel="sponsored noopener noreferrer" className={className}>
      {children}
    </a>
  )
}

export function SponsorsBlock({ ads, heading, style = 'grid', preview }: { ads: PublicAd[]; heading?: string; style?: 'grid' | 'carousel'; preview?: boolean }) {
  return (
    <section>
      <h2 className="display mb-4 text-2xl">{heading || 'Didukung oleh'}</h2>
      <div className={cn(style === 'carousel' ? 'flex snap-x gap-3 overflow-x-auto pb-2' : 'grid grid-cols-2 gap-3 sm:grid-cols-3')}>
        {ads.map((ad) => (
          <div key={ad.id} className={cn('flex flex-col overflow-hidden rounded-2xl bg-surface ring-1 ring-line', style === 'carousel' && 'w-64 shrink-0 snap-start')}>
            {ad.media.kind === 'image' ? (
              <SponsorLink ad={ad} preview={preview} className="grid aspect-[4/3] place-items-center bg-white p-3">
                <img src={mediaSrc(ad.media.url)} alt={ad.sponsorName ?? ad.title} loading="lazy" className="max-h-full max-w-full object-contain" />
              </SponsorLink>
            ) : (
              <YouTube id={ad.media.youtubeId} title={ad.title} />
            )}
            <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
              <p className="truncate text-xs font-semibold">{ad.sponsorName || ad.title}</p>
              {ad.linkUrl && !preview && <ExternalLink className="size-3.5 shrink-0 text-muted" />}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function AdBanner({ ad, preview }: { ad: PublicAd & { status?: string }; preview?: boolean }) {
  return (
    <aside className="relative">
      <span className="absolute top-2 left-2 z-10 rounded-md bg-ink/70 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">Iklan</span>
      {ad.media.kind === 'image' ? (
        <SponsorLink ad={ad} preview={preview} className="block overflow-hidden rounded-2xl bg-white ring-1 ring-line">
          <img src={mediaSrc(ad.media.url)} alt={ad.title} loading="lazy" className="max-h-80 w-full object-cover" />
        </SponsorLink>
      ) : (
        <YouTube id={ad.media.youtubeId} title={ad.title} />
      )}
      <p className="mt-2 text-xs text-muted">
        {ad.title}
        {ad.sponsorName && ` · ${ad.sponsorName}`}
      </p>
    </aside>
  )
}

function PreviewNote({ text }: { text: string }) {
  return <p className="rounded-2xl border-2 border-dashed border-line p-4 text-center text-xs text-muted">{text}</p>
}
