import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ArrowLeft, CheckCircle2, Circle, ClipboardList, ExternalLink, HelpCircle, Plus, Send, Trash2 } from 'lucide-react'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardDescription, CardTitle, Input } from '@/components/ui'
import { api, ApiError, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { EVENT_TYPE_LABEL, rupiah, tanggal } from '@/lib/format'
import type { OrganizerEventDetail } from '@/lib/preview'
import type { EventType, Region } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

/* Semua waktu event diisi dalam WITA (zona bawaan event di backend: Asia/Makassar). */
const TZ_OFFSET = '+08:00'
const toInput = (iso: string | null | undefined) => {
  if (!iso) return ''
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  )
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
const fromInput = (v: string) => (v ? `${v}:00${TZ_OFFSET}` : null)

const selectCls = 'h-11 rounded-xl bg-surface px-3 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none'
const areaCls = 'rounded-xl bg-surface px-3.5 py-2.5 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none'

function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  )
}

/**
 * Hak akses di layar ini mengikuti backend persis:
 *   org.events C/R/U · org.events.categories C/U/D · org.events.form R · ruangan akses per event.
 * Penyelenggara dibekukan = hanya baca. Ini hanya tampilan — backend tetap memeriksa setiap permintaan.
 */
function useWrite() {
  const ctx = useDashboard()
  const frozen = ctx.org.status === 'suspended'
  return (module: string, action: 'C' | 'U' | 'D') => !frozen && ctx.can(module, action)
}

/* ------------------------------ Detail event (buat & ubah) ------------------------------ */

interface DetailValues {
  name: string
  slug: string
  tagline: string
  description: string
  eventType: EventType
  startAt: string
  regionId: string
  venue: string
  venueAddress: string
  registrationOpenAt: string
  registrationCloseAt: string
  maxParticipantsPerOrder: string
  paymentTimeoutMinutes: string
}

const emptyDetail: DetailValues = {
  name: '',
  slug: '',
  tagline: '',
  description: '',
  eventType: 'road_race',
  startAt: '',
  regionId: '',
  venue: '',
  venueAddress: '',
  registrationOpenAt: '',
  registrationCloseAt: '',
  maxParticipantsPerOrder: '5',
  paymentTimeoutMinutes: '60',
}

const fromEvent = (e: OrganizerEventDetail & { regionId?: number | null }): DetailValues => ({
  name: e.name,
  slug: e.slug,
  tagline: e.tagline ?? '',
  description: e.description ?? '',
  eventType: e.eventType,
  startAt: toInput(e.startAt),
  regionId: e.regionId ? String(e.regionId) : '',
  venue: e.venue ?? '',
  venueAddress: e.venueAddress ?? '',
  registrationOpenAt: toInput(e.registrationOpenAt),
  registrationCloseAt: toInput(e.registrationCloseAt),
  maxParticipantsPerOrder: String(e.maxParticipantsPerOrder),
  paymentTimeoutMinutes: String(e.paymentTimeoutMinutes),
})

function validate(v: DetailValues, creating: boolean) {
  const e: Partial<Record<keyof DetailValues, string>> = {}
  if (v.name.trim().length < 3) e.name = 'Minimal 3 karakter'
  if (creating && v.slug && !/^[a-z0-9-]{3,120}$/.test(v.slug)) e.slug = 'Huruf kecil, angka, dan tanda hubung (min. 3)'
  if (!v.startAt) e.startAt = 'Wajib diisi'
  else if (creating && new Date(fromInput(v.startAt)!) <= new Date()) e.startAt = 'Tanggal lomba harus di masa depan'
  if (v.registrationOpenAt && v.registrationCloseAt && v.registrationOpenAt >= v.registrationCloseAt) e.registrationCloseAt = 'Harus setelah pendaftaran dibuka'
  if (v.registrationCloseAt && v.startAt && v.registrationCloseAt > v.startAt) e.registrationCloseAt = 'Harus sebelum hari lomba'
  const max = Number(v.maxParticipantsPerOrder)
  if (!Number.isInteger(max) || max < 1 || max > 50) e.maxParticipantsPerOrder = '1–50'
  const pay = Number(v.paymentTimeoutMinutes)
  if (!Number.isInteger(pay) || pay < 15 || pay > 1440) e.paymentTimeoutMinutes = '15–1440 menit'
  return e
}

const toBody = (v: DetailValues, creating: boolean) => ({
  name: v.name.trim(),
  ...(creating && v.slug && { slug: v.slug }),
  tagline: v.tagline.trim() || null,
  description: v.description.trim() || null,
  eventType: v.eventType,
  startAt: fromInput(v.startAt),
  regionId: v.regionId ? Number(v.regionId) : null,
  venue: v.venue.trim() || null,
  venueAddress: v.venueAddress.trim() || null,
  registrationOpenAt: fromInput(v.registrationOpenAt),
  registrationCloseAt: fromInput(v.registrationCloseAt),
  maxParticipantsPerOrder: Number(v.maxParticipantsPerOrder),
  paymentTimeoutMinutes: Number(v.paymentTimeoutMinutes),
})

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)

function DetailForm({ initial, creating, readOnly, submitLabel, onSubmit }: { initial: DetailValues; creating: boolean; readOnly?: boolean; submitLabel: string; onSubmit: (body: ReturnType<typeof toBody>) => Promise<void> }) {
  const regions = useApi('regions', (signal) => api<Region[]>('/regions', { signal, auth: false }))
  const [v, setV] = useState(initial)
  const [slugTouched, setSlugTouched] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<keyof DetailValues, string>>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState(false)
  const set = (k: keyof DetailValues) => (e: { target: { value: string } }) => {
    setSaved(false)
    setV((s) => ({ ...s, [k]: e.target.value, ...(k === 'name' && creating && !slugTouched && { slug: slugify(e.target.value) }) }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || readOnly) return
    const errs = validate(v, creating)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setError(undefined)
    try {
      await onSubmit(toBody(v, creating))
      setSaved(true)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SLUG_TAKEN') setErrors({ slug: err.message })
      else if (err instanceof ApiError && err.code === 'VALIDATION_FAILED' && Array.isArray(err.details)) {
        setErrors(Object.fromEntries((err.details as { path: string; message: string }[]).map((d) => [d.path, d.message])))
      } else setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {error && <Alert>{error}</Alert>}
      <fieldset disabled={readOnly || busy} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Input label="Nama event *" value={v.name} onChange={set('name')} maxLength={200} error={errors.name} placeholder="mis. Banjarmasin Night Run 2027" />
          <Field label="Jenis lomba" htmlFor="ev-type">
            <select id="ev-type" value={v.eventType} onChange={set('eventType')} className={selectCls}>
              {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((t) => (
                <option key={t} value={t}>
                  {EVENT_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {creating ? (
          <Input
            label="Alamat halaman"
            value={v.slug}
            onChange={(e) => {
              setSlugTouched(true)
              setV((s) => ({ ...s, slug: e.target.value.toLowerCase() }))
            }}
            maxLength={120}
            error={errors.slug}
            hint={`nolai.id/event/${v.slug || '…'} — tidak bisa diubah setelah dibuat`}
          />
        ) : (
          <p className="text-sm text-muted">
            Alamat halaman: <span className="font-semibold text-ink">/event/{v.slug}</span>
          </p>
        )}
        <Input label="Slogan" value={v.tagline} onChange={set('tagline')} maxLength={255} placeholder="Kalimat singkat di bawah judul" />
        <Field label="Deskripsi" htmlFor="ev-desc">
          <textarea id="ev-desc" rows={4} value={v.description} onChange={set('description')} maxLength={20000} className={areaCls} placeholder="Rute, fasilitas, aturan lomba…" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Tanggal & jam start (WITA) *" type="datetime-local" value={v.startAt} onChange={set('startAt')} error={errors.startAt} />
          <Field label="Wilayah" htmlFor="ev-region">
            <select id="ev-region" value={v.regionId} onChange={set('regionId')} className={selectCls} disabled={!regions.data}>
              <option value="">{regions.data ? 'Pilih wilayah' : 'Memuat…'}</option>
              {regions.data?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Input label="Tempat" value={v.venue} onChange={set('venue')} maxLength={200} placeholder="mis. Siring Tendean" />
          <Input label="Alamat tempat" value={v.venueAddress} onChange={set('venueAddress')} maxLength={500} />
          <Input label="Pendaftaran dibuka (WITA)" type="datetime-local" value={v.registrationOpenAt} onChange={set('registrationOpenAt')} hint="Kosong = langsung dibuka saat terbit" />
          <Input label="Pendaftaran ditutup (WITA)" type="datetime-local" value={v.registrationCloseAt} onChange={set('registrationCloseAt')} error={errors.registrationCloseAt} hint="Kosong = sampai kuota habis" />
          <Input label="Maks. peserta per transaksi" type="number" min={1} max={50} value={v.maxParticipantsPerOrder} onChange={set('maxParticipantsPerOrder')} error={errors.maxParticipantsPerOrder} />
          <Input label="Batas waktu bayar (menit)" type="number" min={15} max={1440} value={v.paymentTimeoutMinutes} onChange={set('paymentTimeoutMinutes')} error={errors.paymentTimeoutMinutes} hint="Lewat batas → pesanan batal & kuota kembali" />
        </div>
      </fieldset>
      {!readOnly && (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy} icon={busy ? <Spinner /> : undefined}>
            {submitLabel}
          </Button>
          {saved && !creating && <span className="text-sm text-success">Tersimpan</span>}
        </div>
      )}
    </form>
  )
}

/* ------------------------------ Buat event ------------------------------ */

export function NewEvent() {
  const ctx = useDashboard()
  const navigate = useNavigate()
  const write = useWrite()
  if (!ctx.can('org.events', 'C')) return <p className="text-muted">Anda tidak punya akses untuk membuat event.</p>
  if (!write('org.events', 'C')) return <p className="text-muted">Penyelenggara sedang dibekukan; event baru tidak bisa dibuat.</p>

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/app/event" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Event saya
      </Link>
      <h1 className="display mt-2 text-3xl">Buat event</h1>
      <p className="mt-2 text-sm text-muted">Event dibuat sebagai draf. Setelah itu tambahkan kategori lomba & harga, terbitkan formulir pendaftaran, lalu terbitkan event.</p>
      {ctx.org.status !== 'active' && (
        <Alert tone="warning" className="mt-4">
          Penyelenggara belum terverifikasi. Anda tetap bisa menyiapkan draf; event bisa diterbitkan setelah verifikasi Nolaid.
        </Alert>
      )}
      <Card className="mt-6">
        <DetailForm
          initial={emptyDetail}
          creating
          submitLabel="Buat draf event"
          onSubmit={async (body) => {
            const r = await api<{ id: string }>(orgPath(ctx, '/events'), { method: 'POST', body })
            ctx.reloadEvents()
            // Backend menambahkan event baru ke "ruangan akses" pembuatnya; muat ulang daftar akses.
            ctx.reloadAccess()
            ctx.setEventId(r.id)
            navigate(`/app/event/${r.id}`, { replace: true, state: { created: true } })
          }}
        />
      </Card>
    </div>
  )
}

/* ------------------------------ Kelola event ------------------------------ */

interface FormInfo {
  latest: { status: 'draft' | 'published' | 'archived' } | null
  versions: { status: string }[]
}

export function ManageEvent() {
  const ctx = useDashboard()
  const { eventId = '' } = useParams()
  const location = useLocation()
  const justCreated = (location.state as { created?: boolean } | null)?.created === true
  const base = orgPath(ctx, `/events/${eventId}`)
  // Event yang baru saja dibuat sudah masuk akses pembuatnya di backend, walau daftar akses di sini belum termuat ulang.
  const inScope = !ctx.eventScope || ctx.eventScope.includes(eventId) || justCreated
  const allowed = ctx.can('org.events') && inScope
  const ev = useApi(allowed ? `event-detail:${base}` : null, (signal) => api<OrganizerEventDetail & { regionId: number | null }>(base, { signal }))
  const form = useApi(allowed && ctx.can('org.events.form') ? `form:${base}` : null, (signal) => api<FormInfo>(`${base}/form`, { signal }))
  const write = useWrite()
  const canEdit = write('org.events', 'U')

  if (!ctx.can('org.events')) return <p className="text-muted">Anda tidak punya akses ke Event.</p>
  if (!inScope) return <p className="text-muted">Anda tidak punya akses ke event ini. Minta pemilik penyelenggara menambahkannya ke akses Anda.</p>
  if (ev.error && !ev.data) return <ErrorState error={ev.error} onRetry={ev.reload} />
  if (!ev.data) return <Skeleton className="mx-auto h-96 max-w-5xl" />
  const e = ev.data
  const reload = () => {
    ev.reload()
    ctx.reloadEvents()
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/app/event" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Event saya
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="display text-3xl">{e.name}</h1>
        <StatusBadge status={e.status} />
        {e.holdAt && e.status !== 'cancelled' && <Badge tone="danger">Ditangguhkan Nolaid</Badge>}
        {e.status !== 'draft' && (
          <Link to={`/event/${e.slug}`} target="_blank" className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
            Halaman publik <ExternalLink className="size-3.5" />
          </Link>
        )}
      </div>

      {ctx.org.status === 'suspended' && (
        <Alert tone="danger" className="mt-4">
          Penyelenggara sedang dibekukan Nolaid — event hanya bisa dilihat.
        </Alert>
      )}
      {!canEdit && ctx.org.status !== 'suspended' && (
        <Alert tone="info" className="mt-4">
          Anda hanya punya akses lihat untuk event ini.
        </Alert>
      )}

      {e.holdAt && e.publicNotice && (
        <Alert tone="danger" className="mt-4" title="Ditangguhkan oleh Nolaid">
          {e.publicNotice} Hubungi tim Nolaid untuk informasi lebih lanjut.
        </Alert>
      )}

      <PublishPanel event={e} form={form.data} canEdit={canEdit} base={base} onChanged={reload} />

      <Card className="mt-6">
        <CardTitle>Kategori lomba & harga</CardTitle>
        <CardDescription>Minimal satu kategori aktif dengan harga aktif agar event bisa diterbitkan. Harga bertingkat (Early Bird → Normal) dipakai berurutan sesuai tanggal & kuota.</CardDescription>
        <Categories event={e} base={base} onChanged={ev.reload} />
      </Card>

      <Card className="mt-6">
        <CardTitle>Detail event</CardTitle>
        <div className="mt-4">
          <DetailForm
            key={e.id}
            initial={fromEvent(e)}
            creating={false}
            readOnly={!canEdit}
            submitLabel="Simpan detail"
            onSubmit={async (body) => {
              await api(base, { method: 'PATCH', body })
              reload()
            }}
          />
        </div>
      </Card>
    </div>
  )
}

const STATUS_LABEL: Record<OrganizerEventDetail['status'], [string, 'neutral' | 'success' | 'warning' | 'danger' | 'brand']> = {
  draft: ['Draf', 'neutral'],
  published: ['Terbit', 'success'],
  closed: ['Pendaftaran ditutup', 'warning'],
  finished: ['Selesai', 'brand'],
  cancelled: ['Dibatalkan', 'danger'],
}
const StatusBadge = ({ status }: { status: OrganizerEventDetail['status'] }) => <Badge tone={STATUS_LABEL[status][1]}>{STATUS_LABEL[status][0]}</Badge>

function PublishPanel({ event: e, form, canEdit, base, onChanged }: { event: OrganizerEventDetail; form: FormInfo | undefined; canEdit: boolean; base: string; onChanged: () => void }) {
  const ctx = useDashboard()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; problems?: string[] }>()
  const priced = e.categories.some((c) => c.isActive && c.tiers.some((t) => t.isActive))
  // Tanpa akses Formulir kita tidak tahu statusnya: jangan kunci tombol — backend yang memutuskan.
  const canSeeForm = ctx.can('org.events.form')
  const formPublished = canSeeForm ? !!form?.versions.some((v) => v.status === 'published') : null
  const checks: { ok: boolean | null; label: string; action?: ReactNode }[] = [
    {
      ok: ctx.org.status === 'active',
      label: 'Penyelenggara terverifikasi Nolaid',
      action: ctx.org.status !== 'active' && ctx.can('org.documents') && (
        <Link to="/app/dokumen" className="font-semibold text-brand-600 hover:underline">
          Dokumen
        </Link>
      ),
    },
    { ok: priced, label: 'Ada kategori aktif yang punya harga aktif' },
    {
      ok: formPublished,
      label: canSeeForm ? 'Formulir pendaftaran sudah diterbitkan' : 'Formulir pendaftaran diterbitkan (tidak bisa dicek — Anda tidak punya akses Formulir)',
      action: formPublished === false && (
        <Link to="/app/formulir" onClick={() => ctx.setEventId(e.id)} className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline">
          <ClipboardList className="size-3.5" /> Buka formulir
        </Link>
      ),
    },
    { ok: !e.holdAt, label: 'Tidak ditangguhkan Nolaid' },
  ]
  const ready = checks.every((c) => c.ok !== false)

  async function setStatus(status: 'draft' | 'published' | 'closed' | 'finished' | 'cancelled', confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return
    setBusy(true)
    setError(undefined)
    try {
      await api(`${base}/status`, { method: 'POST', body: { status } })
      onChanged()
    } catch (err) {
      setError({ message: friendlyMessage(err), problems: err instanceof ApiError && Array.isArray(err.details) ? (err.details as string[]) : undefined })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mt-6">
      <CardTitle>{e.status === 'draft' ? 'Siap diterbitkan?' : 'Status event'}</CardTitle>
      {e.status === 'draft' && (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2">
              {c.ok ? <CheckCircle2 className="size-4.5 text-success" /> : c.ok === null ? <HelpCircle className="size-4.5 text-muted" /> : <Circle className="size-4.5 text-muted" />}
              <span className={cn(c.ok !== true && 'text-muted')}>{c.label}</span>
              {c.action && <span className="ml-auto">{c.action}</span>}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <Alert className="mt-4">
          {error.message}
          {error.problems && error.problems.length > 1 && (
            <ul className="mt-1 list-disc pl-5">
              {error.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}
      {canEdit && (
        <div className="mt-4 flex flex-wrap gap-2">
          {e.status === 'draft' && (
            <Button onClick={() => setStatus('published', 'Terbitkan event? Halaman publik akan tampil dan pendaftaran dibuka sesuai jadwal.')} disabled={busy || !ready} icon={busy ? <Spinner /> : <Send className="size-4" />}>
              Terbitkan event
            </Button>
          )}
          {e.status === 'published' && (
            <Button variant="secondary" onClick={() => setStatus('closed', 'Tutup pendaftaran sekarang?')} disabled={busy}>
              Tutup pendaftaran
            </Button>
          )}
          {e.status === 'closed' && !e.holdAt && (
            <Button variant="secondary" onClick={() => setStatus('published')} disabled={busy}>
              Buka lagi pendaftaran
            </Button>
          )}
          {(e.status === 'published' || e.status === 'closed') && new Date(e.startAt) < new Date() && (
            <Button variant="secondary" onClick={() => setStatus('finished', 'Tandai event selesai?')} disabled={busy}>
              Tandai selesai
            </Button>
          )}
          {e.status !== 'cancelled' && e.status !== 'finished' && (
            <Button variant="ghost" className="text-danger" onClick={() => setStatus('cancelled', `Batalkan "${e.name}"? Tindakan ini final. Pengembalian dana peserta diproses bersama tim Nolaid.`)} disabled={busy}>
              Batalkan event
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}

/* ------------------------------ Kategori & harga ------------------------------ */

type Category = OrganizerEventDetail['categories'][number]

function Categories({ event: e, base, onChanged }: { event: OrganizerEventDetail; base: string; onChanged: () => void }) {
  const canCreate = useWrite()('org.events.categories', 'C')
  const [adding, setAdding] = useState(e.categories.length === 0)
  return (
    <div className="mt-4 flex flex-col gap-4">
      {e.categories.map((c) => (
        <CategoryCard key={c.id} c={c} onChanged={onChanged} />
      ))}
      {!e.categories.length && !canCreate && <p className="text-sm text-muted">Belum ada kategori.</p>}
      {canCreate &&
        (adding ? (
          <CategoryForm
            base={base}
            onCancel={e.categories.length ? () => setAdding(false) : undefined}
            onDone={() => {
              setAdding(false)
              onChanged()
            }}
          />
        ) : (
          <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)} className="self-start">
            Tambah kategori
          </Button>
        ))}
    </div>
  )
}

function CategoryForm({ base, onCancel, onDone }: { base: string; onCancel?: () => void; onDone: () => void }) {
  const [v, setV] = useState({ code: '', name: '', distanceKm: '', quota: '', minAge: '', bibPrefix: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))
  const valid = v.code.trim() && v.name.trim() && Number(v.distanceKm) > 0 && Number.isInteger(Number(v.quota)) && Number(v.quota) > 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError(undefined)
    try {
      await api(`${base}/categories`, {
        method: 'POST',
        body: {
          code: v.code.trim().toUpperCase(),
          name: v.name.trim(),
          distanceKm: Number(v.distanceKm),
          quota: Number(v.quota),
          ...(v.minAge && { minAge: Number(v.minAge) }),
          ...(v.bibPrefix.trim() && { bibPrefix: v.bibPrefix.trim() }),
        },
      })
      onDone()
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-paper p-4 ring-1 ring-line">
      <p className="font-bold">Kategori baru</p>
      {error && <Alert className="mt-3">{error}</Alert>}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Input label="Kode *" value={v.code} onChange={set('code')} maxLength={20} placeholder="5K" />
        <Input label="Nama *" value={v.name} onChange={set('name')} maxLength={100} placeholder="Fun Run 5K" />
        <Input label="Jarak (km) *" type="number" min={0.1} step={0.1} value={v.distanceKm} onChange={set('distanceKm')} />
        <Input label="Kuota peserta *" type="number" min={1} value={v.quota} onChange={set('quota')} />
        <Input label="Usia minimal" type="number" min={0} max={100} value={v.minAge} onChange={set('minAge')} hint="Dihitung pada hari lomba" />
        <Input label="Awalan BIB" value={v.bibPrefix} onChange={set('bibPrefix')} maxLength={10} hint="mis. 5 → BIB 5001" />
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit" size="sm" disabled={!valid || busy} icon={busy ? <Spinner /> : undefined}>
          Simpan kategori
        </Button>
        {onCancel && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={busy}>
            Batal
          </Button>
        )}
      </div>
    </form>
  )
}

function CategoryCard({ c, onChanged }: { c: Category; onChanged: () => void }) {
  const ctx = useDashboard()
  const write = useWrite()
  const canUpdate = write('org.events.categories', 'U')
  const canDelete = write('org.events.categories', 'D')
  const canCreate = write('org.events.categories', 'C')
  const [addingTier, setAddingTier] = useState(c.tiers.length === 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
      onChanged()
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }
  const sold = c.soldCount + c.reservedCount

  return (
    <div className={cn('rounded-2xl p-4 ring-1 ring-line', !c.isActive && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-brand-600 px-2 py-0.5 text-sm font-bold text-white">{c.code}</span>
        <p className="font-bold">{c.name}</p>
        <span className="text-sm text-muted">
          {c.distanceKm} km · kuota {c.quota.toLocaleString('id-ID')} · terisi {sold.toLocaleString('id-ID')}
          {c.minAge != null && ` · min. ${c.minAge} th`}
        </span>
        {!c.isActive && <Badge>Nonaktif</Badge>}
        <div className="ml-auto flex gap-1">
          {canUpdate && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => api(orgPath(ctx, `/categories/${c.id}`), { method: 'PATCH', body: { isActive: !c.isActive } }))}>
              {c.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </Button>
          )}
          {canDelete && sold === 0 && (
            <button
              aria-label={`Hapus kategori ${c.code}`}
              disabled={busy}
              onClick={() => confirm(`Hapus kategori ${c.code}?`) && run(() => api(orgPath(ctx, `/categories/${c.id}`), { method: 'DELETE' }))}
              className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger"
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>
      {error && <Alert className="mt-3">{error}</Alert>}

      <div className="mt-3 flex flex-col gap-1.5">
        {c.tiers.map((t) => (
          <div key={t.id} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-paper px-3 py-2 text-sm', !t.isActive && 'opacity-60')}>
            <span className="font-semibold">{t.name}</span>
            <span className="font-bold tabular-nums">{rupiah(t.price)}</span>
            <span className="text-xs text-muted">
              {t.quota != null ? `kuota ${t.quota} · ` : ''}terjual {t.soldCount}
              {t.startsAt && ` · mulai ${tanggal(t.startsAt, { day: 'numeric', month: 'short' })}`}
              {t.endsAt && ` · s.d. ${tanggal(t.endsAt, { day: 'numeric', month: 'short' })}`}
            </span>
            {canUpdate && (
              <button className="ml-auto text-xs font-semibold text-brand-600 hover:underline disabled:opacity-50" disabled={busy} onClick={() => run(() => api(orgPath(ctx, `/tiers/${t.id}`), { method: 'PATCH', body: { isActive: !t.isActive } }))}>
                {t.isActive ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            )}
          </div>
        ))}
        {!c.tiers.length && !addingTier && <p className="text-sm text-warning">Belum ada harga — kategori ini belum bisa dijual.</p>}
      </div>

      {canCreate &&
        (addingTier ? (
          <TierForm
            categoryId={c.id}
            first={!c.tiers.length}
            onCancel={c.tiers.length ? () => setAddingTier(false) : undefined}
            onDone={() => {
              setAddingTier(false)
              onChanged()
            }}
          />
        ) : (
          <button className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline" onClick={() => setAddingTier(true)}>
            <Plus className="size-3.5" /> Tambah tingkat harga
          </button>
        ))}
    </div>
  )
}

function TierForm({ categoryId, first, onCancel, onDone }: { categoryId: string; first: boolean; onCancel?: () => void; onDone: () => void }) {
  const ctx = useDashboard()
  const [v, setV] = useState({ name: first ? 'Normal' : '', price: '', quota: '', startsAt: '', endsAt: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }))
  const price = Number(v.price)
  const valid = v.name.trim() && v.price !== '' && Number.isInteger(price) && price >= 0 && (!v.startsAt || !v.endsAt || v.startsAt < v.endsAt)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError(undefined)
    try {
      await api(orgPath(ctx, `/categories/${categoryId}/tiers`), {
        method: 'POST',
        body: {
          name: v.name.trim(),
          price,
          ...(v.quota && { quota: Number(v.quota) }),
          ...(v.startsAt && { startsAt: fromInput(v.startsAt) }),
          ...(v.endsAt && { endsAt: fromInput(v.endsAt) }),
        },
      })
      onDone()
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl bg-paper p-3 ring-1 ring-line">
      {error && <Alert className="mb-3">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-5">
        <Input label="Nama tingkat *" value={v.name} onChange={set('name')} maxLength={60} placeholder="Early Bird" />
        <Input label="Harga (Rp) *" type="number" min={0} step={1000} value={v.price} onChange={set('price')} />
        <Input label="Kuota tingkat" type="number" min={1} value={v.quota} onChange={set('quota')} hint="Kosong = ikut kuota kategori" />
        <Input label="Mulai (WITA)" type="datetime-local" value={v.startsAt} onChange={set('startsAt')} />
        <Input label="Berakhir (WITA)" type="datetime-local" value={v.endsAt} onChange={set('endsAt')} error={v.startsAt && v.endsAt && v.startsAt >= v.endsAt ? 'Harus setelah mulai' : undefined} />
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="submit" size="sm" disabled={!valid || busy} icon={busy ? <Spinner /> : undefined}>
          Simpan harga
        </Button>
        {onCancel && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={busy}>
            Batal
          </Button>
        )}
      </div>
    </form>
  )
}
