import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GalleryHorizontalEnd,
  HelpCircle,
  Image as ImageIcon,
  LayoutTemplate,
  ListOrdered,
  Megaphone,
  Package,
  Plus,
  Save,
  Send,
  Trash2,
  Type,
  Users,
  Video,
} from 'lucide-react'
import { EventBlocks } from '@/components/eventpage/EventBlocks'
import { MediaLibrary, Modal } from '@/components/media/MediaLibrary'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardTitle, Input } from '@/components/ui'
import { api, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { tanggal } from '@/lib/format'
import { AD_STATUS } from '@/lib/ads'
import { mediaThumb, youtubeId, youtubeThumb } from '@/lib/media'
import { toPreviewEvent, type OrganizerEventDetail } from '@/lib/preview'
import type { BlockType, EventPageState, MediaItem, OrganizerAd, PageBlock, PublicBlock } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { useEventMedia } from '@/lib/useEventMedia'
import { orgPath, useDashboard } from '@/layouts/dashboard'

const BLOCKS: Record<BlockType, { label: string; icon: typeof Plus; hint: string; single?: boolean }> = {
  hero: { label: 'Sampul', icon: LayoutTemplate, hint: 'Judul, tanggal, lokasi, dan tombol daftar', single: true },
  about: { label: 'Tentang event', icon: FileText, hint: 'Paragraf deskripsi' },
  categories: { label: 'Kategori & harga', icon: ListOrdered, hint: 'Otomatis dari kategori dan harga bertingkat', single: true },
  racepack: { label: 'Race pack', icon: Package, hint: 'Otomatis dari info race pack event', single: true },
  registration: { label: 'Formulir pendaftaran', icon: Users, hint: 'Wajib ada; isi formulir diatur di menu Formulir', single: true },
  gallery: { label: 'Galeri foto', icon: GalleryHorizontalEnd, hint: 'Foto rute, medali, jersey, suasana' },
  video: { label: 'Video YouTube', icon: Video, hint: 'Tempel link YouTube' },
  sponsors: { label: 'Sponsor', icon: Megaphone, hint: 'Semua iklan sponsor yang sudah disetujui Nolaid', single: true },
  ad: { label: 'Iklan tunggal', icon: ImageIcon, hint: 'Satu iklan sponsor di posisi tertentu' },
  faq: { label: 'Tanya jawab', icon: HelpCircle, hint: 'Pertanyaan yang sering ditanyakan' },
  text: { label: 'Teks / pengumuman', icon: Type, hint: 'Catatan, info penting, atau peringatan' },
}

const newId = (t: string) => `${t}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

function emptyBlock(type: BlockType): PageBlock {
  const id = newId(type)
  switch (type) {
    case 'hero':
      return { id, type, visible: true, layout: 'image', imageMediaId: null }
    case 'about':
      return { id, type, visible: true, heading: 'Tentang event', body: '' }
    case 'categories':
      return { id, type, visible: true, heading: 'Kategori & harga', style: 'cards' }
    case 'racepack':
      return { id, type, visible: true, heading: 'Race pack' }
    case 'registration':
      return { id, type, visible: true, heading: 'Daftar sekarang' }
    case 'gallery':
      return { id, type, visible: true, heading: 'Galeri', mediaIds: [] }
    case 'video':
      return { id, type, visible: true, heading: '', youtube: '' }
    case 'sponsors':
      return { id, type, visible: true, heading: 'Didukung oleh', style: 'grid' }
    case 'ad':
      return { id, type, visible: true, adId: '' }
    case 'faq':
      return { id, type, visible: true, heading: 'Pertanyaan umum', items: [{ q: '', a: '' }] }
    case 'text':
      return { id, type, visible: true, heading: '', body: '', tone: 'info' }
  }
}

/** Page builder halaman publik event aktif: susun blok, atur isi, pratinjau, simpan draf, terbitkan. */
export default function PageBuilder() {
  const ctx = useDashboard()
  const ev = ctx.event
  const base = ev ? orgPath(ctx, `/events/${ev.id}`) : null
  const page = useApi(base ? `page:${base}` : null, (signal) => api<EventPageState>(`${base}/page`, { signal }))
  const detail = useApi(base ? `event-detail:${base}` : null, (signal) => api<OrganizerEventDetail>(base!, { signal }))
  // Pemegang Halaman event juga boleh melihat daftar iklan (untuk blok Sponsor / Iklan tunggal)
  const ads = useApi(base && (ctx.can('org.events.ads') || ctx.can('org.events.page')) ? `ads:${base}` : null, (signal) => api<OrganizerAd[]>(`${base}/ads`, { signal }))
  const media = useEventMedia(base)

  if (!ctx.can('org.events.page')) return <p className="text-muted">Anda tidak punya akses ke Halaman event. Minta pemilik penyelenggara menambahkan hak "Halaman event".</p>
  if (!ev || !base) return <p className="text-muted">Belum ada event. Buat event dulu di menu Event saya.</p>

  return (
    <div className="mx-auto max-w-[1500px]">
      <p className="text-sm text-muted">{ev.name}</p>
      <h1 className="display mt-1 text-3xl">Halaman event</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Susun halaman publik <b>/event/{ev.slug}</b> dari blok: urutkan, sembunyikan, isi teks, foto, video, dan sponsor. Nama, tanggal, kategori, harga, dan formulir selalu diambil dari data event. Pengunjung baru melihat perubahan setelah Anda menekan <b>Terbitkan</b>.
      </p>
      {page.error && !page.data ? (
        <ErrorState className="mt-6" error={page.error} onRetry={page.reload} />
      ) : !page.data || !detail.data ? (
        <Skeleton className="mt-6 h-96" />
      ) : (
        <Builder
          key={`${ev.id}:${page.data.updatedAt ?? 'new'}`}
          base={base}
          slug={ev.slug}
          state={page.data}
          onSaved={page.reload}
          canEdit={ctx.can('org.events.page', 'U')}
          preview={toPreviewEvent(detail.data, { ...ctx.org, region: ev.region })}
          media={media}
          ads={ads.data ?? []}
        />
      )}
    </div>
  )
}

function Builder({
  base,
  slug,
  state,
  onSaved,
  canEdit,
  preview,
  media,
  ads,
}: {
  base: string
  slug: string
  state: EventPageState
  onSaved: () => void
  canEdit: boolean
  preview: ReturnType<typeof toPreviewEvent>
  media: ReturnType<typeof useEventMedia>
  ads: OrganizerAd[]
}) {
  const [blocks, setBlocks] = useState<PageBlock[]>(state.draft)
  const [saved, setSaved] = useState(() => JSON.stringify(state.draft))
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [adding, setAdding] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const dirty = JSON.stringify(blocks) !== saved

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const update = (id: string, patch: Partial<PageBlock>) => setBlocks((bs) => bs.map((b) => (b.id === id ? ({ ...b, ...patch } as PageBlock) : b)))
  const move = (i: number, d: -1 | 1) =>
    setBlocks((bs) => {
      const j = i + d
      if (j < 0 || j >= bs.length) return bs
      const next = [...bs]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const remove = (id: string) => setBlocks((bs) => bs.filter((b) => b.id !== id))
  const add = (type: BlockType) => {
    const b = emptyBlock(type)
    setBlocks((bs) => {
      // Sampul selalu di atas; blok lain sebelum formulir pendaftaran
      if (type === 'hero') return [b, ...bs]
      const reg = bs.findIndex((x) => x.type === 'registration')
      return reg < 0 ? [...bs, b] : [...bs.slice(0, reg), b, ...bs.slice(reg)]
    })
    setOpen(b.id)
    setAdding(false)
  }

  async function save(publish: boolean) {
    setBusy(publish ? 'publish' : 'save')
    setError(undefined)
    setNotice(undefined)
    try {
      // Video: simpan id YouTube, bukan link lengkap
      const clean = blocks.map((b) => (b.type === 'video' ? { ...b, youtube: youtubeId(b.youtube) ?? b.youtube } : b))
      await api(`${base}/page`, { method: 'PUT', body: { blocks: clean } })
      if (publish) await api(`${base}/page/publish`, { method: 'POST' })
      setSaved(JSON.stringify(clean))
      setNotice(publish ? 'Halaman diterbitkan. Pengunjung sudah melihat versi ini.' : 'Draf disimpan. Tekan Terbitkan agar pengunjung melihatnya.')
      onSaved()
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const resolved = useMemo(() => resolveForPreview(blocks, media.data ?? [], ads), [blocks, media.data, ads])
  const approved = ads.filter((a) => a.status === 'approved')

  const previewView = (
    <EventBlocks
      preview
      event={preview}
      blocks={resolved}
      ads={approved}
      registration={
        <Card className="text-center">
          <p className="display text-xl">Formulir pendaftaran</p>
          <p className="mt-2 text-sm text-muted">Pilih kategori, isi data peserta, lalu bayar. Kolom formulir diatur di menu Formulir.</p>
          <span className="mt-4 inline-flex h-11 items-center rounded-full bg-brand-600 px-6 text-sm font-bold text-white">Lanjut ke pembayaran</span>
        </Card>
      }
    />
  )

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_560px]">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Status & aksi */}
        <Card className="flex flex-wrap items-center gap-3">
          <div className="min-w-48 flex-1 text-sm">
            {state.publishedAt ? (
              <p>
                <Badge tone="success">Terbit</Badge> <span className="text-muted">sejak {tanggal(state.publishedAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </p>
            ) : (
              <p>
                <Badge tone="warning">Belum diterbitkan</Badge> <span className="text-muted">pengunjung masih melihat tata letak bawaan</span>
              </p>
            )}
            {(dirty || state.hasUnpublishedChanges) && <p className="mt-1 text-xs text-warning">{dirty ? 'Ada perubahan yang belum disimpan.' : 'Draf berbeda dengan versi terbit.'}</p>}
          </div>
          <Button variant="ghost" size="sm" className="xl:hidden" icon={<Eye className="size-4" />} onClick={() => setShowPreview((v) => !v)}>
            {showPreview ? 'Tutup pratinjau' : 'Pratinjau'}
          </Button>
          <Link to={`/event/${slug}`} target="_blank" className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand-600 hover:bg-brand-50">
            <ExternalLink className="size-4" /> Halaman publik
          </Link>
          {canEdit && (
            <>
              <Button variant="secondary" icon={busy === 'save' ? <Spinner /> : <Save className="size-4" />} disabled={!!busy || !dirty} onClick={() => void save(false)}>
                Simpan draf
              </Button>
              <Button icon={busy === 'publish' ? <Spinner /> : <Send className="size-4" />} disabled={!!busy} onClick={() => void save(true)}>
                Terbitkan
              </Button>
            </>
          )}
          {error && <Alert className="w-full">{error}</Alert>}
          {notice && (
            <Alert tone="success" className="w-full">
              {notice}
            </Alert>
          )}
        </Card>

        {showPreview && <div className="overflow-hidden rounded-3xl ring-1 ring-line xl:hidden">{previewView}</div>}

        {/* Blok */}
        <ol className="flex flex-col gap-3">
          {blocks.map((b, i) => {
            const meta = BLOCKS[b.type]
            const Icon = meta.icon
            const isOpen = open === b.id
            return (
              <li key={b.id} className={cn('rounded-2xl bg-surface ring-1 ring-line', !b.visible && 'opacity-60', isOpen && 'ring-2 ring-brand-600')}>
                <div className="flex items-center gap-2 p-3">
                  <button type="button" onClick={() => setOpen(isOpen ? null : b.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        {meta.label}
                        {!b.visible && <span className="ml-2 text-xs font-normal text-muted">(disembunyikan)</span>}
                      </span>
                      <span className="block truncate text-xs text-muted">{summary(b, ads) || meta.hint}</span>
                    </span>
                    <ChevronDown className={cn('ml-auto size-4 shrink-0 text-muted transition', isOpen && 'rotate-180')} />
                  </button>
                  {canEdit && (
                    <div className="flex shrink-0 items-center">
                      <IconBtn label="Naikkan" onClick={() => move(i, -1)} disabled={i === 0}>
                        <ArrowUp className="size-4" />
                      </IconBtn>
                      <IconBtn label="Turunkan" onClick={() => move(i, 1)} disabled={i === blocks.length - 1}>
                        <ArrowDown className="size-4" />
                      </IconBtn>
                      {b.type !== 'registration' && (
                        <>
                          <IconBtn label={b.visible ? 'Sembunyikan' : 'Tampilkan'} onClick={() => update(b.id, { visible: !b.visible })}>
                            {b.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                          </IconBtn>
                          <IconBtn label="Hapus blok" danger onClick={() => remove(b.id)}>
                            <Trash2 className="size-4" />
                          </IconBtn>
                        </>
                      )}
                    </div>
                  )}
                </div>
                {isOpen && (
                  <div className="border-t border-line p-4">
                    <BlockEditor block={b} onChange={(p) => update(b.id, p)} readOnly={!canEdit} base={base} media={media} ads={ads} />
                  </div>
                )}
              </li>
            )
          })}
        </ol>

        {canEdit &&
          (adding ? (
            <Card>
              <div className="flex items-center justify-between">
                <CardTitle>Tambah blok</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
                  Batal
                </Button>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {(Object.keys(BLOCKS) as BlockType[])
                  .filter((t) => t !== 'registration')
                  .map((t) => {
                    const m = BLOCKS[t]
                    const Icon = m.icon
                    const taken = m.single && blocks.some((b) => b.type === t)
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={taken}
                        onClick={() => add(t)}
                        className="flex items-start gap-3 rounded-xl p-3 text-left ring-1 ring-line transition hover:bg-brand-50 hover:ring-brand-200 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Icon className="mt-0.5 size-5 shrink-0 text-brand-600" />
                        <span>
                          <span className="block text-sm font-semibold">{m.label}</span>
                          <span className="block text-xs text-muted">{taken ? 'Sudah ada di halaman' : m.hint}</span>
                        </span>
                      </button>
                    )
                  })}
              </div>
            </Card>
          ) : (
            <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)} className="self-start">
              Tambah blok
            </Button>
          ))}
      </div>

      {/* Pratinjau (desktop) */}
      <div className="hidden xl:block">
        <div className="sticky top-24">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Pratinjau draf</p>
          <div className="max-h-[calc(100vh-8rem)] overflow-y-auto rounded-3xl bg-paper ring-1 ring-line">
            <div style={{ zoom: 0.5, width: 1120 }}>{previewView}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Tautan ke menu lain; tanpa hak modulnya, tampil sebagai teks + nama hak yang dibutuhkan. */
function MenuLink({ to, module, label }: { to: string; module: string; label: string }) {
  const ctx = useDashboard()
  if (ctx.can(module))
    return (
      <Link to={to} className="font-semibold text-brand-600 hover:underline">
        {label}
      </Link>
    )
  return (
    <span className="font-semibold" title={`Butuh hak "${label}" — minta pemilik penyelenggara`}>
      {label} <span className="font-normal">(Anda belum punya hak ini)</span>
    </span>
  )
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn('rounded-lg p-2 text-muted transition hover:bg-ink/5 hover:text-ink disabled:opacity-30', danger && 'hover:bg-danger/10 hover:text-danger')}
    >
      {children}
    </button>
  )
}

function summary(b: PageBlock, ads: OrganizerAd[]): string {
  switch (b.type) {
    case 'hero':
      return `Tata letak: ${{ image: 'Foto latar', split: 'Foto samping', minimal: 'Minimal' }[b.layout]}${b.imageMediaId ? ' · dengan foto' : ''}`
    case 'about':
    case 'text':
      return (b.heading || b.body || '').slice(0, 80)
    case 'gallery':
      return `${b.mediaIds.length} foto`
    case 'video':
      return b.youtube ? `YouTube · ${youtubeId(b.youtube) ?? b.youtube}` : 'Belum ada video'
    case 'faq':
      return `${b.items.length} pertanyaan`
    case 'ad': {
      const ad = ads.find((a) => a.id === b.adId)
      return ad ? `${ad.title} · ${AD_STATUS[ad.status]}` : 'Belum memilih iklan'
    }
    case 'categories':
      return b.style === 'table' ? 'Tampilan tabel' : 'Tampilan kartu'
    case 'sponsors':
      return b.style === 'carousel' ? 'Geser horizontal' : 'Grid'
    default:
      return b.heading ?? ''
  }
}

/** Draf → blok siap pratinjau: foto dari galeri, iklan hanya yang sudah disetujui. */
function resolveForPreview(blocks: PageBlock[], media: MediaItem[], ads: OrganizerAd[]): PublicBlock[] {
  const img = (id?: string | null) => {
    const m = media.find((x) => x.id === id)
    return m?.kind === 'image' ? m.url : null
  }
  return blocks.map((b) => {
    if (b.type === 'hero') return { ...b, imageUrl: img(b.imageMediaId) }
    if (b.type === 'gallery') return { ...b, images: b.mediaIds.flatMap((id) => (img(id) ? [{ id, url: img(id)! }] : [])) }
    if (b.type === 'video') return { ...b, youtube: youtubeId(b.youtube) ?? '' }
    if (b.type === 'ad') {
      const ad = ads.find((a) => a.id === b.adId && a.status === 'approved')
      return ad ? { ...b, ad } : b
    }
    return b
  })
}

/* ------------------------------ Editor per blok ------------------------------ */

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

const area = 'min-h-28 rounded-xl bg-surface px-3.5 py-2.5 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none'
const select = 'h-11 rounded-xl bg-surface px-3 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none'

function Choice<T extends string>({ value, options, onChange, disabled }: { value: T; options: [T, string][]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          disabled={disabled}
          onClick={() => onChange(v)}
          className={cn('rounded-full px-4 py-1.5 text-sm font-semibold ring-1 transition', value === v ? 'bg-brand-600 text-white ring-brand-600' : 'ring-line hover:bg-paper')}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

function BlockEditor({
  block: b,
  onChange,
  readOnly,
  base,
  media,
  ads,
}: {
  block: PageBlock
  onChange: (p: Partial<PageBlock>) => void
  readOnly: boolean
  base: string
  media: ReturnType<typeof useEventMedia>
  ads: OrganizerAd[]
}) {
  const [picker, setPicker] = useState<'hero' | 'gallery' | 'video' | null>(null)
  const items = media.data ?? []
  const heading =
    'heading' in b ? (
      <Input label="Judul blok" value={b.heading ?? ''} maxLength={120} disabled={readOnly} onChange={(e) => onChange({ heading: e.target.value } as Partial<PageBlock>)} />
    ) : null

  let body: ReactNode = null
  switch (b.type) {
    case 'hero': {
      const m = items.find((x) => x.id === b.imageMediaId)
      body = (
        <>
          <Field label="Tata letak">
            <Choice
              value={b.layout}
              disabled={readOnly}
              onChange={(layout) => onChange({ layout })}
              options={[
                ['image', 'Foto latar'],
                ['split', 'Foto samping'],
                ['minimal', 'Minimal'],
              ]}
            />
          </Field>
          {b.layout !== 'minimal' && (
            <Field label="Foto utama" hint="Kosong = banner dari pengaturan tampilan event, atau warna utama.">
              <div className="flex items-center gap-3">
                {m && <img src={mediaThumb(m)} alt="" className="h-16 w-24 rounded-lg object-cover" />}
                {!readOnly && (
                  <Button type="button" size="sm" variant="secondary" icon={<ImageIcon className="size-4" />} onClick={() => setPicker('hero')}>
                    {m ? 'Ganti foto' : 'Pilih foto'}
                  </Button>
                )}
                {m && !readOnly && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ imageMediaId: null })}>
                    Hapus
                  </Button>
                )}
              </div>
            </Field>
          )}
          <Input label="Subjudul" value={b.subtitle ?? ''} maxLength={200} disabled={readOnly} placeholder="Kosong = slogan event" onChange={(e) => onChange({ subtitle: e.target.value })} />
          <Input label="Teks tombol" value={b.ctaLabel ?? ''} maxLength={40} disabled={readOnly} placeholder="Daftar sekarang" onChange={(e) => onChange({ ctaLabel: e.target.value })} />
        </>
      )
      break
    }
    case 'about':
      body = (
        <>
          {heading}
          <Field label="Isi">
            <textarea className={area} value={b.body} maxLength={5000} disabled={readOnly} onChange={(e) => onChange({ body: e.target.value })} />
          </Field>
        </>
      )
      break
    case 'text':
      body = (
        <>
          {heading}
          <Field label="Isi">
            <textarea className={area} value={b.body} maxLength={3000} disabled={readOnly} onChange={(e) => onChange({ body: e.target.value })} />
          </Field>
          <Field label="Gaya">
            <Choice
              value={b.tone}
              disabled={readOnly}
              onChange={(tone) => onChange({ tone })}
              options={[
                ['plain', 'Biasa'],
                ['info', 'Info'],
                ['warning', 'Peringatan'],
              ]}
            />
          </Field>
        </>
      )
      break
    case 'categories':
      body = (
        <>
          {heading}
          <Field label="Tampilan">
            <Choice
              value={b.style}
              disabled={readOnly}
              onChange={(style) => onChange({ style })}
              options={[
                ['cards', 'Kartu'],
                ['table', 'Tabel'],
              ]}
            />
          </Field>
          <p className="text-xs text-muted">Kategori, harga bertingkat, dan sisa kuota diambil otomatis dari data event.</p>
        </>
      )
      break
    case 'racepack':
      body = (
        <>
          {heading}
          <p className="text-xs text-muted">Isi race pack dan jadwal pengambilan diambil dari data event.</p>
        </>
      )
      break
    case 'registration':
      body = (
        <>
          {heading}
          <p className="text-xs text-muted">
            Blok ini wajib ada dan tidak bisa disembunyikan. Kolom formulir diatur di menu{' '}
            <MenuLink to="/app/formulir" module="org.events.form" label="Formulir" />
            .
          </p>
        </>
      )
      break
    case 'gallery': {
      const chosen = b.mediaIds.map((id) => items.find((x) => x.id === id)).filter(Boolean) as MediaItem[]
      body = (
        <>
          {heading}
          <Field label={`Foto (${chosen.length})`}>
            <div className="flex flex-wrap gap-2">
              {chosen.map((m) => (
                <img key={m.id} src={mediaThumb(m)} alt="" className="h-16 w-20 rounded-lg object-cover" />
              ))}
              {!readOnly && (
                <Button type="button" size="sm" variant="secondary" icon={<ImageIcon className="size-4" />} onClick={() => setPicker('gallery')}>
                  Pilih foto
                </Button>
              )}
            </div>
          </Field>
        </>
      )
      break
    }
    case 'video': {
      const vid = youtubeId(b.youtube)
      body = (
        <>
          {heading}
          <Input label="Link YouTube" value={b.youtube} disabled={readOnly} placeholder="https://youtu.be/…" onChange={(e) => onChange({ youtube: e.target.value })} error={b.youtube && !vid ? 'Link YouTube tidak dikenali' : undefined} />
          {!readOnly && items.some((m) => m.kind === 'youtube') && (
            <Button type="button" size="sm" variant="ghost" className="self-start" onClick={() => setPicker('video')}>
              Pilih dari galeri video
            </Button>
          )}
          {vid && <img src={youtubeThumb(vid)} alt="" className="w-48 rounded-lg" />}
          <Input label="Keterangan" value={b.caption ?? ''} maxLength={200} disabled={readOnly} onChange={(e) => onChange({ caption: e.target.value })} />
        </>
      )
      break
    }
    case 'sponsors':
      body = (
        <>
          {heading}
          <Field label="Tampilan">
            <Choice
              value={b.style}
              disabled={readOnly}
              onChange={(style) => onChange({ style })}
              options={[
                ['grid', 'Grid'],
                ['carousel', 'Geser horizontal'],
              ]}
            />
          </Field>
          <p className="text-xs text-muted">
            Menampilkan semua iklan sponsor yang sudah disetujui Nolaid. Kelola di menu{' '}
            <MenuLink to="/app/iklan" module="org.events.ads" label="Iklan & sponsor" />
            .
          </p>
        </>
      )
      break
    case 'ad':
      body = (
        <>
          <Field label="Iklan" hint="Hanya tampil untuk pengunjung setelah disetujui Nolaid.">
            <select className={select} value={b.adId} disabled={readOnly} onChange={(e) => onChange({ adId: e.target.value })}>
              <option value="">Pilih iklan…</option>
              {ads.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} — {AD_STATUS[a.status]}
                </option>
              ))}
            </select>
          </Field>
          {!ads.length && (
            <p className="text-xs text-muted">
              Belum ada iklan. Buat di menu{' '}
              <MenuLink to="/app/iklan" module="org.events.ads" label="Iklan & sponsor" />
              .
            </p>
          )}
        </>
      )
      break
    case 'faq':
      body = (
        <>
          {heading}
          {b.items.map((it, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-xl bg-paper p-3">
              <Input label={`Pertanyaan ${i + 1}`} value={it.q} maxLength={200} disabled={readOnly} onChange={(e) => onChange({ items: b.items.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
              <textarea className={area} placeholder="Jawaban" value={it.a} maxLength={2000} disabled={readOnly} onChange={(e) => onChange({ items: b.items.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} />
              {!readOnly && (
                <Button type="button" size="sm" variant="ghost" className="self-end" onClick={() => onChange({ items: b.items.filter((_, j) => j !== i) })}>
                  Hapus pertanyaan
                </Button>
              )}
            </div>
          ))}
          {!readOnly && b.items.length < 30 && (
            <Button type="button" size="sm" variant="secondary" className="self-start" icon={<Plus className="size-4" />} onClick={() => onChange({ items: [...b.items, { q: '', a: '' }] })}>
              Tambah pertanyaan
            </Button>
          )}
        </>
      )
      break
  }

  return (
    <div className="flex flex-col gap-4">
      {body}
      {picker && (
        <Modal title={picker === 'video' ? 'Pilih video' : picker === 'gallery' ? 'Pilih foto galeri' : 'Pilih foto utama'} onClose={() => setPicker(null)} wide>
          <MediaLibrary
            base={base}
            media={media}
            canAdd={!readOnly}
            canDelete={false}
            pick={{
              kind: picker === 'video' ? 'youtube' : 'image',
              selected: b.type === 'gallery' ? b.mediaIds : b.type === 'hero' && b.imageMediaId ? [b.imageMediaId] : [],
              onPick: (m) => {
                if (b.type === 'hero') {
                  onChange({ imageMediaId: m.id })
                  setPicker(null)
                } else if (b.type === 'gallery') {
                  onChange({ mediaIds: b.mediaIds.includes(m.id) ? b.mediaIds.filter((x) => x !== m.id) : [...b.mediaIds, m.id].slice(0, 24) })
                } else if (b.type === 'video' && m.kind === 'youtube') {
                  onChange({ youtube: m.youtubeId })
                  setPicker(null)
                }
              },
            }}
          />
          {picker === 'gallery' && (
            <div className="mt-4 flex justify-end">
              <Button onClick={() => setPicker(null)}>Selesai</Button>
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}

