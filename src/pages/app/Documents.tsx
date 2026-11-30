import { useRef, useState, type FormEvent } from 'react'
import { FileLock2, Lock, Trash2, Upload } from 'lucide-react'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardDescription, CardTitle } from '@/components/ui'
import { api, friendlyMessage } from '@/lib/api'
import { ACCEPT, DOC_LABEL, fileSize, REVIEW } from '@/lib/documents'
import { tanggal } from '@/lib/format'
import type { DocumentType, OrgDocument } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

const MAX_BYTES = 5 * 1024 * 1024
const TYPES = Object.keys(DOC_LABEL) as DocumentType[]

/** Dokumen verifikasi. Berkas dienkripsi di server dan hanya bisa dibuka tim Nolaid. */
export default function Documents() {
  const ctx = useDashboard()
  const allowed = ctx.can('org.documents')
  const docs = useApi(allowed ? orgPath(ctx, '/documents') : null, (signal) => api<OrgDocument[]>(orgPath(ctx, '/documents'), { signal }))

  if (!allowed) return <p className="text-muted">Anda tidak punya akses ke dokumen. Minta pemilik menambahkan hak "Dokumen" di menu Tim & hak akses.</p>

  const has = (t: DocumentType) => docs.data?.some((d) => d.type === t && d.reviewStatus !== 'rejected')

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm text-muted">{ctx.org.name}</p>
      <h1 className="display mt-1 text-3xl">Dokumen verifikasi</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Unggah dokumen untuk verifikasi penyelenggara, rekening pencairan, dan izin event.</p>

      <Alert tone="info" className="mt-5" title="Data Anda dilindungi">
        Setiap berkas dienkripsi (AES-256) sebelum disimpan. Berkas tidak bisa diunduh kembali dari dasbor, tidak tampil di halaman publik, dan hanya bisa dibuka tim Nolaid. Setiap akses tercatat.
      </Alert>

      {docs.data && (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {(
            [
              ['owner_id', 'Wajib untuk verifikasi penyelenggara'],
              ['bank_proof', 'Wajib sebelum pencairan dana'],
              ['event_permit', 'Disarankan untuk tiap event'],
            ] as [DocumentType, string][]
          ).map(([t, why]) => (
            <Card key={t} className="p-4">
              <p className="text-sm font-bold">{DOC_LABEL[t]}</p>
              <p className="mt-0.5 text-xs text-muted">{why}</p>
              <Badge tone={has(t) ? 'success' : 'warning'} className="mt-2">
                {has(t) ? 'Sudah diunggah' : 'Belum ada'}
              </Badge>
            </Card>
          ))}
        </div>
      )}

      {ctx.can('org.documents', 'C') && <UploadCard onUploaded={docs.reload} />}

      {docs.error && !docs.data ? (
        <ErrorState className="mt-6" error={docs.error} onRetry={docs.reload} />
      ) : !docs.data ? (
        <Skeleton className="mt-6 h-40" />
      ) : (
        <Card className="mt-6 overflow-x-auto p-0">
          <CardTitle className="p-6 pb-4">Dokumen terunggah</CardTitle>
          {docs.data.length ? (
            <table className="w-full min-w-[640px] text-left text-sm">
              <tbody className="divide-y divide-line border-t border-line">
                {docs.data.map((d) => (
                  <DocRow key={d.id} d={d} onChanged={docs.reload} />
                ))}
              </tbody>
            </table>
          ) : (
            <p className="px-6 pb-6 text-sm text-muted">Belum ada dokumen.</p>
          )}
        </Card>
      )}
    </div>
  )
}

function DocRow({ d, onChanged }: { d: OrgDocument; onChanged: () => void }) {
  const ctx = useDashboard()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  async function remove() {
    if (!confirm(`Hapus "${d.fileName}"? Isi berkas akan dimusnahkan permanen.`)) return
    setBusy(true)
    try {
      await api(orgPath(ctx, `/documents/${d.id}`), { method: 'DELETE' })
      onChanged()
    } catch (e) {
      setError(friendlyMessage(e))
      setBusy(false)
    }
  }
  return (
    <tr>
      <td className="px-6 py-3">
        <p className="flex items-center gap-1.5 font-semibold">
          <FileLock2 className="size-4 shrink-0 text-muted" /> {d.fileName}
        </p>
        <p className="text-xs text-muted">
          {DOC_LABEL[d.type]}
          {d.event && ` · ${d.event}`} · {fileSize(d.sizeBytes)}
        </p>
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </td>
      <td className="px-6 py-3 text-muted">{tanggal(d.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
      <td className="px-6 py-3">
        <Badge tone={REVIEW[d.reviewStatus].tone}>{REVIEW[d.reviewStatus].label}</Badge>
        {d.reviewNote && <p className="mt-1 max-w-56 text-xs text-muted">{d.reviewNote}</p>}
      </td>
      <td className="px-6 py-3 text-right">
        {d.reviewStatus === 'accepted' ? (
          <span title="Dokumen yang sudah disetujui dikunci" className="inline-flex text-muted">
            <Lock className="size-4" />
          </span>
        ) : !ctx.can('org.documents', 'D') ? null : (
          <button aria-label="Hapus dokumen" onClick={remove} disabled={busy} className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-50">
            {busy ? <Spinner /> : <Trash2 className="size-4" />}
          </button>
        )}
      </td>
    </tr>
  )
}

function UploadCard({ onUploaded }: { onUploaded: () => void }) {
  const ctx = useDashboard()
  const input = useRef<HTMLInputElement>(null)
  const [type, setType] = useState<DocumentType>('owner_id')
  const [eventId, setEventId] = useState(ctx.event?.id ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [ok, setOk] = useState<string>()

  function pick(f: File | null) {
    setError(undefined)
    setOk(undefined)
    if (f && f.size > MAX_BYTES) {
      setError('Ukuran berkas maksimal 5 MB')
      return setFile(null)
    }
    if (f && !ACCEPT.split(',').includes(f.type)) {
      setError('Format berkas harus PDF, JPG, atau PNG')
      return setFile(null)
    }
    setFile(f)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!file || busy) return
    const fd = new FormData()
    fd.set('type', type)
    if (type === 'event_permit') fd.set('eventId', eventId)
    fd.set('file', file)
    setBusy(true)
    setError(undefined)
    try {
      await api(orgPath(ctx, '/documents'), { method: 'POST', body: fd })
      setOk(`“${file.name}” terunggah dan menunggu tinjauan Nolaid.`)
      setFile(null)
      if (input.current) input.current.value = ''
      onUploaded()
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const selectCls = 'h-11 rounded-xl bg-surface px-3 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none'
  return (
    <Card className="mt-6">
      <CardTitle>Unggah dokumen</CardTitle>
      <CardDescription>PDF, JPG, atau PNG · maks. 5 MB · pastikan tulisan terbaca jelas.</CardDescription>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        {error && <Alert>{error}</Alert>}
        {ok && <Alert tone="success">{ok}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="doc-type" className="text-sm font-semibold">
              Jenis dokumen
            </label>
            <select id="doc-type" value={type} onChange={(e) => setType(e.target.value as DocumentType)} className={selectCls}>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOC_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          {type === 'event_permit' && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="doc-event" className="text-sm font-semibold">
                Event
              </label>
              <select id="doc-event" value={eventId} onChange={(e) => setEventId(e.target.value)} className={selectCls} required>
                <option value="">Pilih event</option>
                {ctx.events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line px-6 py-8 text-center hover:border-brand-600/50">
          <Upload className="size-6 text-muted" />
          <span className="text-sm font-semibold">{file ? `${file.name} (${fileSize(file.size)})` : 'Pilih berkas'}</span>
          <input ref={input} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        </label>
        <Button type="submit" disabled={!file || busy || (type === 'event_permit' && !eventId)} icon={busy ? <Spinner /> : <Upload className="size-4" />} className="self-start">
          Unggah terenkripsi
        </Button>
      </form>
    </Card>
  )
}
