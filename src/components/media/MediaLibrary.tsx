import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Check, ImagePlus, Link2, Trash2, X } from 'lucide-react'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Button, Input } from '@/components/ui'
import { api, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { mediaThumb, youtubeId } from '@/lib/media'
import type { MediaItem } from '@/lib/types'
import type { useEventMedia } from '@/lib/useEventMedia'

const MAX_MB = 5

interface Props {
  base: string
  media: ReturnType<typeof useEventMedia>
  canAdd: boolean
  canDelete: boolean
  /** Mode pilih: klik media memanggil onPick. `kind` membatasi jenis yang bisa dipilih. */
  pick?: { kind?: 'image' | 'youtube'; selected?: string[]; onPick: (m: MediaItem) => void }
}

/** Galeri media event: unggah foto (JPG/PNG/WebP ≤ 5 MB), tambah link YouTube, hapus, atau pilih. */
export function MediaLibrary({ base, media, canAdd, canDelete, pick }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  const [yt, setYt] = useState('')

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setError(undefined)
    for (const f of Array.from(files)) {
      if (f.size > MAX_MB * 1024 * 1024) {
        setError(`${f.name}: ukuran maksimal ${MAX_MB} MB`)
        continue
      }
      setBusy(`Mengunggah ${f.name}…`)
      try {
        const fd = new FormData()
        fd.append('file', f)
        await api(`${base}/media`, { method: 'POST', body: fd })
      } catch (e) {
        setError(`${f.name}: ${friendlyMessage(e)}`)
      }
    }
    setBusy(null)
    if (fileRef.current) fileRef.current.value = ''
    media.reload()
  }

  async function addYoutube(e: FormEvent) {
    e.preventDefault()
    if (!youtubeId(yt)) {
      setError('Link YouTube tidak dikenali. Contoh: https://youtu.be/xxxxxxxxxxx')
      return
    }
    setBusy('Menambahkan video…')
    setError(undefined)
    try {
      await api(`${base}/media/youtube`, { method: 'POST', body: { youtubeUrl: yt } })
      setYt('')
      media.reload()
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function remove(m: MediaItem) {
    if (!confirm(`Hapus ${m.kind === 'image' ? 'foto' : 'video'} "${m.name}"? Blok yang memakainya tidak akan menampilkannya lagi.`)) return
    setBusy('Menghapus…')
    setError(undefined)
    try {
      await api(`${base}/media/${m.id}`, { method: 'DELETE' })
      media.reload()
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const items = (media.data ?? []).filter((m) => !pick?.kind || m.kind === pick.kind)

  return (
    <div className="flex flex-col gap-4">
      {canAdd && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {pick?.kind !== 'youtube' && (
            <>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => void upload(e.target.files)} />
              <Button type="button" variant="secondary" icon={<ImagePlus className="size-4" />} onClick={() => fileRef.current?.click()} disabled={!!busy}>
                Unggah foto
              </Button>
            </>
          )}
          {pick?.kind !== 'image' && (
            <form onSubmit={addYoutube} className="flex flex-1 items-end gap-2">
              <div className="flex-1">
                <Input label="Video YouTube" value={yt} onChange={(e) => setYt(e.target.value)} placeholder="https://youtu.be/…" />
              </div>
              <Button type="submit" variant="secondary" icon={<Link2 className="size-4" />} disabled={!!busy || !yt.trim()}>
                Tambah
              </Button>
            </form>
          )}
        </div>
      )}
      {busy && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Spinner /> {busy}
        </p>
      )}
      {error && <Alert>{error}</Alert>}
      {media.error && !media.data ? (
        <ErrorState error={media.error} onRetry={media.reload} />
      ) : !media.data ? (
        <Skeleton className="h-32" />
      ) : !items.length ? (
        <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-sm text-muted">
          {pick?.kind === 'youtube' ? 'Belum ada video. Tempel link YouTube di atas.' : pick?.kind === 'image' ? 'Belum ada foto. Unggah JPG, PNG, atau WebP (maks. 5 MB).' : 'Belum ada media.'}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((m) => {
            const selected = pick?.selected?.includes(m.id)
            const tile: ReactNode = (
              <>
                <img src={mediaThumb(m)} alt="" loading="lazy" className="aspect-[4/3] w-full bg-paper object-cover" />
                <span className="absolute top-2 left-2 rounded-md bg-ink/70 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">{m.kind === 'image' ? 'Foto' : 'YouTube'}</span>
                {selected && (
                  <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-brand-600 text-white">
                    <Check className="size-4" />
                  </span>
                )}
                <span className="block truncate px-2 py-1.5 text-left text-xs">{m.name}</span>
              </>
            )
            return (
              <li key={m.id} className={cn('relative overflow-hidden rounded-xl bg-surface ring-1 ring-line', selected && 'ring-2 ring-brand-600')}>
                {pick ? (
                  <button type="button" className="block w-full" onClick={() => pick.onPick(m)}>
                    {tile}
                  </button>
                ) : (
                  <div>{tile}</div>
                )}
                {canDelete && !pick && (
                  <button
                    type="button"
                    onClick={() => void remove(m)}
                    className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-white/90 text-muted shadow hover:text-danger"
                    aria-label={`Hapus ${m.name}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Dialog sederhana (overlay) untuk memilih media. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={cn('max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-surface p-6 shadow-xl sm:rounded-3xl', wide ? 'max-w-4xl' : 'max-w-2xl')} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="display text-xl">{title}</p>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-ink/5" aria-label="Tutup">
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
