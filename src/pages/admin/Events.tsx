import { useEffect, useState, type FormEvent } from 'react'
import { Ban, PauseCircle, PlayCircle, Search, Undo2 } from 'lucide-react'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardTitle, Input } from '@/components/ui'
import { api, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { tanggal } from '@/lib/format'
import type { AdminEvent } from '@/lib/types'
import { useApi } from '@/lib/useApi'

const STATUS: Record<AdminEvent['status'], { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'brand' }> = {
  draft: { label: 'Draf', tone: 'neutral' },
  published: { label: 'Terbit', tone: 'success' },
  closed: { label: 'Ditutup', tone: 'warning' },
  finished: { label: 'Selesai', tone: 'brand' },
  cancelled: { label: 'Dibatalkan', tone: 'danger' },
}

type Filter = 'active' | 'held' | 'cancelled' | 'all'
const FILTERS: { key: Filter; label: string; query: Record<string, string | undefined> }[] = [
  { key: 'active', label: 'Terbit', query: { status: 'published' } },
  { key: 'held', label: 'Ditangguhkan', query: { held: 'yes' } },
  { key: 'cancelled', label: 'Dibatalkan', query: { status: 'cancelled' } },
  { key: 'all', label: 'Semua', query: {} },
]

type Action = 'hold' | 'release' | 'cancel' | 'refund'

/** Admin Nolaid: intervensi event (mis. izin kepolisian ditunda/dicabut). */
export default function AdminEvents() {
  const [filter, setFilter] = useState<Filter>('active')
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [action, setAction] = useState<{ event: AdminEvent; kind: Action } | null>(null)
  const [done, setDone] = useState<string>()
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])
  const f = FILTERS.find((x) => x.key === filter)!
  const list = useApi(`admin-events:${filter}:${query}`, (signal) => api<AdminEvent[]>('/admin/events', { signal, query: { ...f.query, q: query } }))

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="display text-3xl">Intervensi event</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Tangguhkan pendaftaran bila izin keramaian ditinjau ulang, buka kembali setelah beres, atau batalkan bila izin ditolak. Peserta hanya melihat pengumuman publik; alasan internal tidak pernah tampil di luar panel ini.
      </p>
      {done && <Alert tone="success" className="mt-5">{done}</Alert>}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-surface p-1 ring-1 ring-line">
          {FILTERS.map((t) => (
            <button key={t.key} onClick={() => setFilter(t.key)} className={cn('shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition', filter === t.key ? 'bg-brand-600 text-white' : 'text-muted hover:text-ink')}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative sm:ml-auto sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input aria-label="Cari event" placeholder="Cari event / penyelenggara" value={q} onChange={(e) => setQ(e.target.value)} className="w-full pl-9" maxLength={100} />
        </div>
      </div>

      {action && (
        <ActionForm
          key={`${action.event.id}:${action.kind}`}
          event={action.event}
          kind={action.kind}
          onCancel={() => setAction(null)}
          onDone={(msg) => {
            setAction(null)
            setDone(msg)
            list.reload()
          }}
        />
      )}

      {list.error && !list.data ? (
        <ErrorState className="mt-6" error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="mt-6 h-64" />
      ) : !list.data.length ? (
        <Card className="mt-6 py-12 text-center text-sm text-muted">Tidak ada event.</Card>
      ) : (
        <Card className="mt-6 overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-left text-sm">
            <tbody className="divide-y divide-line">
              {list.data.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="px-5 py-4">
                    <a href={`/event/${e.slug}`} target="_blank" rel="noreferrer" className="font-bold hover:underline">
                      {e.name}
                    </a>
                    <p className="text-xs text-muted">
                      {e.organizer.name} · {tanggal(e.startAt, { day: 'numeric', month: 'short', year: 'numeric' })} · {Number(e.paidOrders)} pesanan lunas
                    </p>
                    {e.holdAt && (
                      <div className="mt-2 max-w-xl rounded-lg bg-danger/5 p-2.5 text-xs ring-1 ring-danger/15">
                        <p>
                          <span className="font-semibold">Internal:</span> {e.holdReason}
                        </p>
                        {e.publicNotice && (
                          <p className="mt-1 text-muted">
                            <span className="font-semibold">Publik:</span> {e.publicNotice}
                          </p>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Badge>
                      {e.holdAt && e.status !== 'cancelled' && <Badge tone="danger">Ditangguhkan</Badge>}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {e.status !== 'cancelled' && e.status !== 'finished' && !e.holdAt && (
                        <Button size="sm" variant="secondary" icon={<PauseCircle className="size-4" />} onClick={() => setAction({ event: e, kind: 'hold' })}>
                          Tangguhkan
                        </Button>
                      )}
                      {e.holdAt && e.status !== 'cancelled' && (
                        <Button size="sm" variant="secondary" icon={<PlayCircle className="size-4" />} onClick={() => setAction({ event: e, kind: 'release' })}>
                          Buka kembali
                        </Button>
                      )}
                      {e.status !== 'cancelled' && e.status !== 'finished' && (
                        <Button size="sm" variant="danger" icon={<Ban className="size-4" />} onClick={() => setAction({ event: e, kind: 'cancel' })}>
                          Batalkan
                        </Button>
                      )}
                      {e.status === 'cancelled' && Number(e.paidOrders) > 0 && (
                        <Button size="sm" variant="danger" icon={<Undo2 className="size-4" />} onClick={() => setAction({ event: e, kind: 'refund' })}>
                          Refund semua
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}

const ACTION: Record<Action, { title: string; confirm: string; danger: boolean; done: string }> = {
  hold: { title: 'Tangguhkan pendaftaran', confirm: 'Tangguhkan', danger: false, done: 'Event ditangguhkan. Pendaftaran terkunci dan pengumuman tampil di halaman event.' },
  release: { title: 'Buka kembali event', confirm: 'Buka kembali', danger: false, done: 'Penangguhan dicabut. Pendaftaran berjalan lagi sesuai jadwal.' },
  cancel: { title: 'Batalkan event', confirm: 'Batalkan event', danger: true, done: 'Event dibatalkan. Lanjutkan dengan refund peserta.' },
  refund: { title: 'Refund semua pesanan lunas', confirm: 'Refund semua', danger: true, done: '' },
}

function ActionForm({ event, kind, onCancel, onDone }: { event: AdminEvent; kind: Action; onCancel: () => void; onDone: (msg: string) => void }) {
  const cfg = ACTION[kind]
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState(kind === 'cancel' ? 'Event ini dibatalkan karena izin dari pihak berwenang tidak terbit. Dana peserta dikembalikan penuh.' : 'Pendaftaran dihentikan sementara menunggu izin dari pihak berwenang. Informasi terbaru akan diumumkan di halaman ini.')
  const [note, setNote] = useState('')
  const [slug, setSlug] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const needsReason = kind === 'hold' || kind === 'cancel'
  const valid =
    kind === 'release' ? true : kind === 'refund' ? slug === event.slug && note.trim().length >= 10 : reason.trim().length >= 10 && notice.trim().length >= 10

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError(undefined)
    try {
      const path = { hold: 'hold', release: 'release', cancel: 'cancel', refund: 'refund-all' }[kind]
      const body =
        kind === 'release' ? { ...(note.trim() && { note: note.trim() }) } : kind === 'refund' ? { confirmSlug: slug, note: note.trim() } : { reason: reason.trim(), notice: notice.trim() }
      const r = await api<{ refunded?: number; failed?: string[] }>(`/admin/events/${event.id}/${path}`, { method: 'POST', body })
      onDone(kind === 'refund' ? `${r.refunded ?? 0} pesanan direfund${r.failed?.length ? `, ${r.failed.length} gagal: ${r.failed.join(', ')}` : ''}.` : cfg.done)
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const area = 'rounded-xl bg-surface px-3.5 py-2.5 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none'
  return (
    <Card className={cn('mt-6 ring-2', cfg.danger ? 'ring-danger/30' : 'ring-brand-600/30')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <CardTitle>{cfg.title}</CardTitle>
          <p className="mt-1 text-sm text-muted">{event.name}</p>
        </div>
        {error && <Alert>{error}</Alert>}
        {needsReason && (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-reason" className="text-sm font-semibold">
                Alasan internal * <span className="font-normal text-muted">(hanya terlihat admin Nolaid)</span>
              </label>
              <textarea id="act-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="mis. Surat Polresta no. 12/IV menunda izin keramaian" className={area} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-notice" className="text-sm font-semibold">
                Pengumuman publik * <span className="font-normal text-muted">(tampil di halaman event)</span>
              </label>
              <textarea id="act-notice" rows={2} maxLength={300} value={notice} onChange={(e) => setNotice(e.target.value)} className={area} />
              <p className="text-xs text-muted">{notice.length}/300 · jangan cantumkan data pribadi atau nomor surat.</p>
            </div>
          </>
        )}
        {kind === 'cancel' && (
          <Alert tone="warning">Pembatalan bersifat final: event tidak bisa diterbitkan lagi. Setelah dibatalkan, lakukan refund semua pesanan lunas.</Alert>
        )}
        {(kind === 'release' || kind === 'refund') && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="act-note" className="text-sm font-semibold">
              {kind === 'refund' ? 'Catatan *' : 'Catatan (opsional)'}
            </label>
            <textarea id="act-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={area} placeholder={kind === 'refund' ? 'mis. Refund penuh karena izin ditolak (min. 10 karakter)' : 'mis. Izin terbit, surat no. …'} />
          </div>
        )}
        {kind === 'refund' && (
          <>
            <Alert tone="warning">
              Semua {Number(event.paidOrders)} pesanan lunas akan ditandai refund, BIB dibatalkan, dan saldo penyelenggara dikurangi. Pengembalian uang ke rekening peserta dilakukan terpisah lewat dasbor payment gateway.
            </Alert>
            <Input label={`Ketik slug event untuk konfirmasi: ${event.slug}`} value={slug} onChange={(e) => setSlug(e.target.value)} autoComplete="off" />
          </>
        )}
        <div className="flex gap-2">
          <Button type="submit" variant={cfg.danger ? 'danger' : 'primary'} disabled={!valid || busy} icon={busy ? <Spinner /> : undefined}>
            {cfg.confirm}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
            Batal
          </Button>
        </div>
      </form>
    </Card>
  )
}
