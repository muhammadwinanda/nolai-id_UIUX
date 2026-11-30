import { useState } from 'react'
import { Link } from 'react-router'
import { Check, ExternalLink, Undo2, X } from 'lucide-react'
import { YouTube } from '@/components/eventpage/EventBlocks'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card } from '@/components/ui'
import { can } from '@/lib/access'
import { AD_STATUS, AD_TONE } from '@/lib/ads'
import { api, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { tanggal } from '@/lib/format'
import { mediaSrc } from '@/lib/media'
import type { AdForReview, AdStatus, Me } from '@/lib/types'
import { useApi } from '@/lib/useApi'

const TABS: [AdStatus | 'all', string][] = [
  ['pending', 'Menunggu'],
  ['approved', 'Tayang'],
  ['rejected', 'Ditolak'],
  ['taken_down', 'Diturunkan'],
  ['all', 'Semua'],
]

/** Moderasi iklan sponsor penyelenggara: setujui, tolak (dengan alasan), atau turunkan yang sudah tayang. */
export default function AdminAds() {
  const me = useApi('me', (signal) => api<Me>('/auth/me', { signal }))
  const [tab, setTab] = useState<AdStatus | 'all'>('pending')
  const ads = useApi(`admin-ads:${tab}`, (signal) => api<AdForReview[]>('/admin/ads', { query: { status: tab }, signal }))
  const p = me.data?.platform.permissions
  if (p && !can(p, 'admin.ads')) return <p className="mx-auto max-w-6xl text-muted">Anda tidak punya akses ke moderasi iklan.</p>
  const canReview = can(p, 'admin.ads', 'U')

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="display text-3xl">Moderasi iklan</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Iklan sponsor dari penyelenggara tampil di halaman event hanya setelah disetujui. Iklan yang diubah penyelenggara kembali ke antrean. Penolakan dan penurunan wajib disertai alasan, yang terlihat oleh penyelenggara.
      </p>
      <div className="mt-5 flex flex-wrap gap-1">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn('rounded-full px-4 py-1.5 text-sm font-semibold transition', tab === k ? 'bg-ink text-white' : 'text-muted hover:bg-ink/5 hover:text-ink')}>
            {l}
          </button>
        ))}
      </div>
      {ads.error && !ads.data ? (
        <ErrorState className="mt-6" error={ads.error} onRetry={ads.reload} />
      ) : !ads.data ? (
        <Skeleton className="mt-6 h-64" />
      ) : !ads.data.length ? (
        <p className="mt-6 rounded-2xl border-2 border-dashed border-line p-10 text-center text-sm text-muted">{tab === 'pending' ? 'Tidak ada iklan yang menunggu persetujuan.' : 'Tidak ada iklan.'}</p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {ads.data.map((ad) => (
            <ReviewCard key={ad.id} ad={ad} canReview={canReview} onDone={ads.reload} />
          ))}
        </div>
      )}
    </div>
  )
}

function ReviewCard({ ad, canReview, onDone }: { ad: AdForReview; canReview: boolean; onDone: () => void }) {
  const [mode, setMode] = useState<'rejected' | 'taken_down' | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function review(status: 'approved' | 'rejected' | 'taken_down') {
    setBusy(true)
    setError(undefined)
    try {
      await api(`/admin/ads/${ad.id}`, { method: 'PATCH', body: { status, note: note.trim() || undefined } })
      onDone()
    } catch (e) {
      setError(friendlyMessage(e))
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3 overflow-hidden p-0">
      {ad.media.kind === 'image' ? (
        <a href={mediaSrc(ad.media.url)} target="_blank" rel="noreferrer" className="grid aspect-video place-items-center bg-paper">
          <img src={mediaSrc(ad.media.url)} alt={ad.title} className="max-h-full max-w-full object-contain" />
        </a>
      ) : (
        <YouTube id={ad.media.youtubeId} title={ad.title} />
      )}
      <div className="flex flex-col gap-2 px-5 pb-5">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {ad.title}
          <Badge tone={AD_TONE[ad.status]}>{AD_STATUS[ad.status]}</Badge>
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted">Sponsor</dt>
          <dd>{ad.sponsorName || '—'}</dd>
          <dt className="text-muted">Penyelenggara</dt>
          <dd>{ad.organizer.name}</dd>
          <dt className="text-muted">Event</dt>
          <dd>
            <Link to={`/event/${ad.event.slug}`} target="_blank" className="text-brand-600 hover:underline">
              {ad.event.name}
            </Link>
          </dd>
          <dt className="text-muted">Tautan</dt>
          <dd className="truncate">
            {ad.linkUrl ? (
              <a href={ad.linkUrl} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-1 text-brand-600 hover:underline">
                {ad.linkUrl} <ExternalLink className="size-3" />
              </a>
            ) : (
              '—'
            )}
          </dd>
          <dt className="text-muted">Diperbarui</dt>
          <dd>{tanggal(ad.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}</dd>
        </dl>
        {ad.reviewNote && <p className="rounded-xl bg-paper px-3 py-2 text-xs text-muted">Catatan: {ad.reviewNote}</p>}
        {error && <Alert>{error}</Alert>}
        {canReview &&
          (mode ? (
            <div className="flex flex-col gap-2">
              <textarea
                className="min-h-20 rounded-xl bg-surface px-3 py-2 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
                placeholder={mode === 'rejected' ? 'Alasan penolakan (mis. tautan tidak sesuai, foto buram)' : 'Alasan menurunkan iklan'}
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setMode(null)}>
                  Batal
                </Button>
                <Button size="sm" variant="danger" disabled={busy || !note.trim()} icon={busy ? <Spinner /> : undefined} onClick={() => void review(mode)}>
                  {mode === 'rejected' ? 'Tolak iklan' : 'Turunkan iklan'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              {ad.status === 'approved' ? (
                <Button size="sm" variant="secondary" icon={<Undo2 className="size-4" />} onClick={() => setMode('taken_down')}>
                  Turunkan
                </Button>
              ) : (
                <>
                  {ad.status !== 'rejected' && (
                    <Button size="sm" variant="secondary" icon={<X className="size-4" />} onClick={() => setMode('rejected')}>
                      Tolak
                    </Button>
                  )}
                  <Button size="sm" icon={busy ? <Spinner /> : <Check className="size-4" />} disabled={busy} onClick={() => void review('approved')}>
                    Setujui
                  </Button>
                </>
              )}
            </div>
          ))}
      </div>
    </Card>
  )
}
