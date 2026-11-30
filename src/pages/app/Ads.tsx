import { useState, type FormEvent } from 'react'
import { ExternalLink, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { MediaLibrary, Modal } from '@/components/media/MediaLibrary'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardDescription, CardTitle, Input } from '@/components/ui'
import { AD_STATUS, AD_TONE } from '@/lib/ads'
import { api, friendlyMessage } from '@/lib/api'
import { tanggal } from '@/lib/format'
import { mediaThumb } from '@/lib/media'
import type { MediaItem, OrganizerAd } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { useEventMedia } from '@/lib/useEventMedia'
import { orgPath, useDashboard } from '@/layouts/dashboard'

/** Iklan sponsor event aktif. Tayang di halaman event setelah disetujui tim Nolaid. */
export default function Ads() {
  const ctx = useDashboard()
  const ev = ctx.event
  const base = ev ? orgPath(ctx, `/events/${ev.id}`) : null
  const ads = useApi(base ? `ads:${base}` : null, (signal) => api<OrganizerAd[]>(`${base}/ads`, { signal }))
  const media = useEventMedia(base)
  const [editing, setEditing] = useState<OrganizerAd | 'new' | null>(null)

  if (!ctx.can('org.events.ads')) return <p className="text-muted">Anda tidak punya akses ke Iklan & sponsor. Minta pemilik penyelenggara menambahkan hak "Iklan & sponsor".</p>
  if (!ev || !base) return <p className="text-muted">Belum ada event. Buat event dulu di menu Event saya.</p>

  async function remove(ad: OrganizerAd) {
    if (!confirm(`Hapus iklan "${ad.title}"?${ad.status === 'approved' ? ' Iklan langsung hilang dari halaman event.' : ''}`)) return
    try {
      await api(`${base}/ads/${ad.id}`, { method: 'DELETE' })
      ads.reload()
    } catch (e) {
      alert(friendlyMessage(e))
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm text-muted">{ev.name}</p>
      <h1 className="display mt-1 text-3xl">Iklan & sponsor</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Pasang banner foto atau video YouTube sponsor di halaman event. Setiap iklan baru atau yang diubah <b>ditinjau tim Nolaid</b> dulu sebelum tayang. Tempatkan iklan lewat blok <b>Sponsor</b> atau <b>Iklan tunggal</b> di menu Halaman event.
      </p>

      <Card className="mt-6 overflow-hidden p-0">
        <div className="flex flex-wrap items-start justify-between gap-3 p-6 pb-4">
          <div>
            <CardTitle>Daftar iklan</CardTitle>
            <CardDescription>Status: Menunggu persetujuan → Tayang, atau Ditolak dengan alasan.</CardDescription>
          </div>
          {ctx.can('org.events.ads', 'C') && (
            <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
              Buat iklan
            </Button>
          )}
        </div>
        {ads.error && !ads.data ? (
          <ErrorState className="m-6" error={ads.error} onRetry={ads.reload} />
        ) : !ads.data ? (
          <Skeleton className="m-6 h-32" />
        ) : !ads.data.length ? (
          <p className="border-t border-line px-6 py-8 text-center text-sm text-muted">Belum ada iklan.</p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {ads.data.map((ad) => (
              <li key={ad.id} className="flex flex-wrap items-start gap-4 px-6 py-4">
                <img src={mediaThumb(ad.media)} alt="" className="h-20 w-28 shrink-0 rounded-xl bg-paper object-cover ring-1 ring-line" />
                <div className="min-w-48 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {ad.title}
                    <Badge tone={AD_TONE[ad.status]}>{AD_STATUS[ad.status]}</Badge>
                    <span className="text-xs font-normal text-muted">{ad.media.kind === 'image' ? 'Foto' : 'Video YouTube'}</span>
                  </p>
                  {ad.sponsorName && <p className="text-sm text-muted">{ad.sponsorName}</p>}
                  {ad.linkUrl && (
                    <a href={ad.linkUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-brand-600 hover:underline">
                      {ad.linkUrl} <ExternalLink className="size-3" />
                    </a>
                  )}
                  {ad.reviewNote && (ad.status === 'rejected' || ad.status === 'taken_down') && (
                    <Alert tone="danger" className="mt-2">
                      Catatan Nolaid: {ad.reviewNote}
                    </Alert>
                  )}
                  <p className="mt-1 text-[11px] text-muted">Diperbarui {tanggal(ad.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </div>
                <div className="flex gap-1">
                  {ctx.can('org.events.ads', 'U') && (
                    <Button size="sm" variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(ad)}>
                      Ubah
                    </Button>
                  )}
                  {ctx.can('org.events.ads', 'D') && (
                    <button type="button" onClick={() => void remove(ad)} className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger" aria-label={`Hapus ${ad.title}`}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="mt-6">
        <CardTitle>Galeri media event</CardTitle>
        <CardDescription>Foto (JPG, PNG, WebP, maks. 5 MB) dan video YouTube. Dipakai bersama oleh iklan dan halaman event.</CardDescription>
        <div className="mt-4">
          <MediaLibrary
            base={base}
            media={media}
            canAdd={ctx.can('org.events.ads', 'C') || ctx.can('org.events.page', 'U')}
            canDelete={ctx.can('org.events.ads', 'D') || ctx.can('org.events.page', 'U')}
          />
        </div>
      </Card>

      {editing && (
        <AdForm
          base={base}
          ad={editing === 'new' ? null : editing}
          media={media}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            ads.reload()
          }}
        />
      )}
    </div>
  )
}

function AdForm({ base, ad, media, onClose, onSaved }: { base: string; ad: OrganizerAd | null; media: ReturnType<typeof useEventMedia>; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(ad?.title ?? '')
  const [sponsorName, setSponsorName] = useState(ad?.sponsorName ?? '')
  const [linkUrl, setLinkUrl] = useState(ad?.linkUrl ?? '')
  const [picked, setPicked] = useState<MediaItem | null>(ad ? { id: ad.mediaId, ...ad.media } : null)
  const [choosing, setChoosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!picked) return setError('Pilih foto atau video iklan')
    setBusy(true)
    setError(undefined)
    try {
      const body = { title: title.trim(), sponsorName: sponsorName.trim() || undefined, linkUrl: linkUrl.trim(), mediaId: picked.id }
      if (ad) await api(`${base}/ads/${ad.id}`, { method: 'PATCH', body })
      else await api(`${base}/ads`, { method: 'POST', body })
      onSaved()
    } catch (err) {
      setError(friendlyMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={ad ? 'Ubah iklan' : 'Buat iklan'} onClose={onClose} wide={choosing}>
      {choosing ? (
        <>
          <MediaLibrary
            base={base}
            media={media}
            canAdd
            canDelete={false}
            pick={{
              selected: picked ? [picked.id] : [],
              onPick: (m) => {
                setPicked(m)
                setChoosing(false)
              },
            }}
          />
          <Button variant="ghost" className="mt-4" onClick={() => setChoosing(false)}>
            Kembali
          </Button>
        </>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          {ad?.status === 'approved' && (
            <Alert tone="warning">Iklan ini sedang tayang. Mengubah judul, sponsor, tautan, atau media akan menurunkannya sampai ditinjau ulang oleh Nolaid.</Alert>
          )}
          <Input label="Judul iklan" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder="mis. Promo sepatu lari 20%" />
          <Input label="Nama sponsor (opsional)" value={sponsorName} onChange={(e) => setSponsorName(e.target.value)} maxLength={120} />
          <Input label="Tautan (opsional)" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} maxLength={500} placeholder="https://…" hint="Harus diawali https://. Dibuka di tab baru saat banner diklik." />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Media iklan</span>
            <div className="flex items-center gap-3">
              {picked && <img src={mediaThumb(picked)} alt="" className="h-20 w-28 rounded-xl object-cover ring-1 ring-line" />}
              <Button type="button" variant="secondary" size="sm" icon={<ImagePlus className="size-4" />} onClick={() => setChoosing(true)}>
                {picked ? 'Ganti media' : 'Pilih foto / video'}
              </Button>
            </div>
            <span className="text-xs text-muted">Foto banner disarankan rasio 3:1 atau 4:3. Video cukup link YouTube.</span>
          </div>
          {error && <Alert>{error}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={busy || title.trim().length < 2} icon={busy ? <Spinner /> : undefined}>
              {ad ? 'Simpan & kirim ulang' : 'Kirim untuk ditinjau'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
