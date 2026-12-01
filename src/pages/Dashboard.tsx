import { useState } from 'react'
import { Link } from 'react-router'
import { Download } from 'lucide-react'
import { ParticipantTable } from '@/components/dashboard/ParticipantTable'
import { WaitingRoomPanel } from '@/components/dashboard/WaitingRoomPanel'
import { Button, Card, CardDescription, CardTitle } from '@/components/ui'
import { Alert, ErrorState, Skeleton } from '@/components/States'
import { api, apiPage, download, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { rupiah, tanggal } from '@/lib/format'
import type { EventStats, Participant } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

const today = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'Asia/Makassar' }).format(new Date())

/** Ringkasan event aktif: statistik, pendaftaran harian, kuota, jersey, ruang tunggu, pendaftar terbaru. */
export default function Dashboard() {
  const ctx = useDashboard()
  const { event } = ctx
  const base = event ? orgPath(ctx, `/events/${event.id}`) : null
  const stats = useApi(base && `${base}/stats`, (signal) => api<EventStats>(`${base}/stats`, { signal }))
  const latest = useApi(base && `${base}/participants:latest`, (signal) => apiPage<Participant>(`${base}/participants`, { query: { perPage: 8 }, signal }))
  const [exportError, setExportError] = useState<unknown>()
  const canExport = ctx.can('org.participants.export')

  if (!event) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="display text-3xl">Belum ada event</h1>
        <p className="mt-3 text-muted">Buat event pertama Anda, lalu atur kategori, harga, dan formulir pendaftaran sebelum diterbitkan.</p>
        {ctx.can('org.events', 'C') && ctx.org.status !== 'suspended' && (
          <Link to="/app/event/baru" className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white hover:bg-brand-700">
            Buat event
          </Link>
        )}
      </div>
    )
  }

  const s = stats.data
  const daily = s?.dailyRegistrations ?? []
  const max = Math.max(1, ...daily.map((d) => d.count))
  const maxJersey = Math.max(1, ...(s?.jerseySizes ?? []).map((j) => j.count))

  async function exportCsv() {
    setExportError(undefined)
    try {
      await download(`${base}/participants.csv`, `peserta-${event!.slug}.csv`)
    } catch (e) {
      setExportError(e)
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{today}</p>
          <h1 className="display mt-1 text-3xl">{event.name}</h1>
        </div>
        {canExport && (
          <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => void exportCsv()}>
            Ekspor peserta (CSV)
          </Button>
        )}
      </div>
      {exportError != null && <Alert className="mt-4">{friendlyMessage(exportError)}</Alert>}

      {stats.error && !s ? (
        <ErrorState className="mt-8" error={stats.error} onRetry={stats.reload} />
      ) : !s ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Peserta lunas', value: s.registered.toLocaleString('id-ID'), sub: `dari ${s.quota.toLocaleString('id-ID')} slot` },
              { label: 'Pendapatan bersih', value: rupiah(s.organizerNet), sub: `bruto ${rupiah(s.grossPaid)}` },
              { label: 'Menunggu bayar', value: s.pendingOrders.toLocaleString('id-ID'), sub: 'pesanan' },
              { label: 'Hari menuju race', value: s.daysToRace > 0 ? String(s.daysToRace) : s.daysToRace === 0 ? 'Hari ini' : 'Selesai', sub: tanggal(event.startAt, { day: 'numeric', month: 'short', year: 'numeric' }) },
            ].map((c, i) => (
              <Card key={c.label} className={cn('p-5', i === 0 && 'bg-brand-600 text-white ring-0')}>
                <p className={cn('text-sm', i === 0 ? 'text-white/75' : 'text-muted')}>{c.label}</p>
                <p className="display mt-2 text-3xl">{c.value}</p>
                <p className={cn('mt-1 text-sm', i === 0 ? 'text-white/75' : 'text-muted')}>{c.sub}</p>
              </Card>
            ))}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
            <div className="flex flex-col gap-6">
              <Card>
                <CardTitle>Pendaftaran harian</CardTitle>
                <CardDescription>Peserta lunas per hari, 14 hari terakhir</CardDescription>
                {daily.length ? (
                  <div className="mt-6 flex h-52 items-end gap-1.5">
                    {daily.map((d, i) => (
                      <div key={d.day} className="group flex h-full max-w-12 flex-1 flex-col items-center justify-end gap-1" title={`${tanggal(d.day, { day: 'numeric', month: 'short' })}: ${d.count}`}>
                        <span className="text-[11px] font-semibold opacity-0 transition group-hover:opacity-100">{d.count}</span>
                        <div className={cn('w-full rounded-md transition', i === daily.length - 1 ? 'bg-accent-500' : 'bg-brand-200 group-hover:bg-brand-600')} style={{ height: `${(d.count / max) * 88}%` }} />
                        <span className="text-[10px] text-muted">{tanggal(d.day, { day: 'numeric' })}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-6 text-sm text-muted">Belum ada pendaftaran lunas dalam 14 hari terakhir.</p>
                )}
              </Card>
              {ctx.can('org.events.waiting_room') && <WaitingRoomPanel base={base!} canManage={ctx.can('org.events.waiting_room', 'U')} />}
            </div>

            <Card>
              <CardTitle>Kuota per kategori</CardTitle>
              <div className="mt-5 flex flex-col gap-5">
                {s.categories.map((c) => {
                  const pct = c.quota ? Math.round(((c.sold + c.reserved) / c.quota) * 100) : 0
                  return (
                    <div key={c.id}>
                      <div className="flex items-baseline justify-between">
                        <span className="display text-xl">{c.code}</span>
                        <span className="text-sm text-muted">
                          <b className="text-ink">{c.sold}</b> lunas · {c.reserved} ditahan / {c.quota}
                        </span>
                      </div>
                      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-line">
                        <div className="h-full bg-brand-600" style={{ width: `${c.quota ? (c.sold / c.quota) * 100 : 0}%` }} />
                        <div className="h-full bg-accent-400" style={{ width: `${c.quota ? (c.reserved / c.quota) * 100 : 0}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-muted">{pct}% terisi</p>
                    </div>
                  )
                })}
                <div className="rounded-xl bg-paper p-4">
                  <p className="text-sm font-bold">Rekap ukuran jersey</p>
                  {s.jerseySizes.length ? (
                    <div className="mt-3 flex h-20 items-end gap-2">
                      {s.jerseySizes.map((j) => (
                        <div key={j.size} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                          <span className="text-[10px] text-muted">{j.count}</span>
                          <div className="w-full rounded bg-ink/80" style={{ height: `${(j.count / maxJersey) * 70}%` }} />
                          <span className="text-[11px] font-bold">{j.size}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted">Belum ada data.</p>
                  )}
                </div>
                <p className="text-xs text-muted">Race pack diambil: {s.racepackCollected.toLocaleString('id-ID')} peserta</p>
              </div>
            </Card>
          </div>
        </>
      )}

      <Card className="mt-6 overflow-hidden p-0">
        <div className="flex items-center justify-between p-6 pb-4">
          <CardTitle>Pendaftar terbaru</CardTitle>
          <Link to="/app/peserta" className="text-sm font-bold text-brand-600 hover:underline">
            Lihat semua
          </Link>
        </div>
        <ParticipantTable rows={latest.data?.data} error={latest.error} onRetry={latest.reload} />
      </Card>
    </div>
  )
}
