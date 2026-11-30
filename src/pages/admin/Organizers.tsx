import { useEffect, useState, type FormEvent } from 'react'
import { BadgeCheck, Ban, Eye, FileLock2, Landmark, RotateCcw, Search, X } from 'lucide-react'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardTitle, Input } from '@/components/ui'
import { roleLabel } from '@/lib/access'
import { api, friendlyMessage } from '@/lib/api'
import { DOC_LABEL, fileSize, openDocument, REVIEW } from '@/lib/documents'
import { cn } from '@/lib/cn'
import { rupiah, tanggal } from '@/lib/format'
import type { AdminOrganizer, AdminOrganizerDetail, OrgDocument, OrganizerStatus } from '@/lib/types'
import { useApi } from '@/lib/useApi'

const STATUS: Record<OrganizerStatus, { label: string; tone: 'warning' | 'success' | 'danger' }> = {
  pending: { label: 'Menunggu', tone: 'warning' },
  active: { label: 'Terverifikasi', tone: 'success' },
  suspended: { label: 'Dibekukan', tone: 'danger' },
}

const ACTION_LABEL: Record<string, string> = {
  'organizer.apply': 'Mengajukan pendaftaran',
  'organizer.verify': 'Diverifikasi',
  'organizer.reject': 'Ditolak',
  'organizer.suspend': 'Dibekukan',
  'organizer.reactivate': 'Diaktifkan kembali',
  'organizer.fee_update': 'Potongan platform diubah',
  'organizer.update': 'Profil diperbarui',
  'organizer.bank_change': 'Rekening diganti',
  'organizer.bank_verify': 'Rekening diverifikasi',
}

const TABS: { key: OrganizerStatus | 'all'; label: string }[] = [
  { key: 'pending', label: 'Menunggu verifikasi' },
  { key: 'active', label: 'Terverifikasi' },
  { key: 'suspended', label: 'Dibekukan' },
  { key: 'all', label: 'Semua' },
]

const fee = (type: 'percent' | 'flat', value: number) => (type === 'percent' ? `${value}%` : `${rupiah(value)}/tiket`)

/** Admin Nolaid: meninjau, memverifikasi, menolak, dan membekukan penyelenggara. */
export default function AdminOrganizers() {
  const [tab, setTab] = useState<OrganizerStatus | 'all'>('pending')
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])

  const list = useApi(`admin-orgs:${tab}:${query}`, (signal) =>
    api<AdminOrganizer[]>('/admin/organizers', { signal, query: { status: tab === 'all' ? undefined : tab, q: query } }),
  )

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="display text-3xl">Verifikasi penyelenggara</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Periksa identitas, kontak, dan anggota tim sebelum memverifikasi. Penyelenggara yang belum terverifikasi tidak bisa menerbitkan event. Semua keputusan tercatat di riwayat audit.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-surface p-1 ring-1 ring-line">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn('shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition', tab === t.key ? 'bg-brand-600 text-white' : 'text-muted hover:text-ink')}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative sm:ml-auto sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input aria-label="Cari penyelenggara" placeholder="Cari nama, email, slug" value={q} onChange={(e) => setQ(e.target.value)} className="w-full pl-9" maxLength={100} />
        </div>
      </div>

      {list.error && !list.data ? (
        <ErrorState className="mt-6" error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton className="mt-6 h-64" />
      ) : !list.data.length ? (
        <Card className="mt-6 py-12 text-center text-sm text-muted">Tidak ada penyelenggara{tab !== 'all' && ` berstatus “${STATUS[tab].label}”`}.</Card>
      ) : (
        <Card className="mt-6 overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Penyelenggara</th>
                <th className="px-5 py-3 font-semibold">Pemilik akun</th>
                <th className="px-5 py-3 font-semibold">Wilayah</th>
                <th className="px-5 py-3 font-semibold">Event</th>
                <th className="px-5 py-3 font-semibold">Daftar</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {list.data.map((o) => (
                <tr key={o.id} onClick={() => setSelected(o.id)} className="cursor-pointer hover:bg-paper">
                  <td className="px-5 py-3">
                    <button className="text-left font-bold hover:underline" onClick={() => setSelected(o.id)}>
                      {o.name}
                    </button>
                    <p className="text-xs text-muted">{o.email}</p>
                  </td>
                  <td className="px-5 py-3">
                    {o.owner ? (
                      <>
                        <p>{o.owner.fullName}</p>
                        <p className="text-xs text-muted">{o.owner.email}</p>
                      </>
                    ) : (
                      <span className="text-danger">Tanpa pemilik</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-muted">{o.region ?? '—'}</td>
                  <td className="px-5 py-3 tabular-nums">{o.eventCount}</td>
                  <td className="px-5 py-3 text-muted">{tanggal(o.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="px-5 py-3">
                    <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {selected && <OrganizerPanel id={selected} onClose={() => setSelected(null)} onChanged={list.reload} />}
    </div>
  )
}

type Decision = 'verify' | 'reject' | 'suspend' | 'reactivate' | 'fee'

function OrganizerPanel({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const d = useApi(`admin-org:${id}`, (signal) => api<AdminOrganizerDetail>(`/admin/organizers/${id}`, { signal }))
  const [decision, setDecision] = useState<Decision | null>(null)
  const [done, setDone] = useState<string>()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const o = d.data
  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button aria-label="Tutup" className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Detail penyelenggara" className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-paper shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-paper/95 px-5 py-4 backdrop-blur">
          <div className="min-w-0">
            <p className="truncate font-bold">{o?.name ?? 'Memuat…'}</p>
            {o && <p className="text-xs text-muted">/{o.slug}</p>}
          </div>
          {o && <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>}
          <button aria-label="Tutup" onClick={onClose} className="ml-auto rounded-lg p-1.5 text-muted hover:bg-ink/5">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5">
          {d.error && !o ? (
            <ErrorState error={d.error} onRetry={d.reload} />
          ) : !o ? (
            <Skeleton className="h-96" />
          ) : (
            <>
              {done && <Alert tone="success">{done}</Alert>}

              {decision ? (
                <DecisionForm
                  org={o}
                  decision={decision}
                  onCancel={() => setDecision(null)}
                  onDone={(msg) => {
                    setDecision(null)
                    setDone(msg)
                    d.reload()
                    onChanged()
                  }}
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {o.status === 'pending' && (
                    <>
                      <Button icon={<BadgeCheck className="size-4" />} onClick={() => setDecision('verify')} disabled={o.missingDocuments.length > 0} title={o.missingDocuments.length ? 'Setujui dokumen wajib terlebih dahulu' : undefined}>
                        Verifikasi
                      </Button>
                      <Button variant="secondary" icon={<Ban className="size-4" />} onClick={() => setDecision('reject')}>
                        Tolak
                      </Button>
                    </>
                  )}
                  {o.status === 'active' && (
                    <Button variant="danger" icon={<Ban className="size-4" />} onClick={() => setDecision('suspend')}>
                      Bekukan
                    </Button>
                  )}
                  {o.status === 'suspended' && (
                    <Button icon={<RotateCcw className="size-4" />} onClick={() => setDecision('reactivate')} disabled={o.missingDocuments.length > 0}>
                      Aktifkan kembali
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => setDecision('fee')}>
                    Ubah potongan
                  </Button>
                </div>
              )}

              {o.status !== 'active' && o.missingDocuments.length > 0 && (
                <Alert tone="warning" title="Dokumen wajib belum disetujui">
                  {o.missingDocuments.map((t) => DOC_LABEL[t]).join(', ')}. Verifikasi baru bisa dilakukan setelah dokumen ini diunggah penyelenggara dan Anda setujui.
                </Alert>
              )}

              <DocumentsCard docs={o.documents} onChanged={() => { d.reload(); onChanged() }} />

              <BankCard org={o} onChanged={d.reload} />

              <Card className="p-5">
                <CardTitle>Profil</CardTitle>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <Row k="Badan hukum" v={o.legalName} />
                  <Row k="Email" v={o.email} />
                  <Row k="Telepon" v={o.phone} />
                  <Row k="Wilayah" v={o.region} />
                  <Row k="Potongan" v={fee(o.platformFeeType, o.platformFeeValue)} />
                  <Row k="Terdaftar" v={tanggal(o.createdAt, { dateStyle: 'medium', timeStyle: 'short' })} />
                </dl>
              </Card>

              <Card className="p-5">
                <CardTitle>Anggota tim ({o.members.length})</CardTitle>
                <ul className="mt-3 divide-y divide-line text-sm">
                  {o.members.map((m) => (
                    <li key={m.userId} className="flex items-center gap-3 py-2">
                      <div className="min-w-0">
                        <p className="font-semibold">{m.fullName}</p>
                        <p className="truncate text-xs text-muted">
                          {m.email}
                          {m.phone && ` · ${m.phone}`} · akun sejak {tanggal(m.joinedAt, { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      </div>
                      <Badge className="ml-auto" tone={m.role === 'owner' ? 'brand' : 'neutral'}>
                        {roleLabel(m.role)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5">
                <CardTitle>Event ({o.events.length})</CardTitle>
                {o.events.length ? (
                  <ul className="mt-3 divide-y divide-line text-sm">
                    {o.events.map((e) => (
                      <li key={e.id} className="flex items-center gap-3 py-2">
                        <a href={`/event/${e.slug}`} target="_blank" rel="noreferrer" className="font-semibold hover:underline">
                          {e.name}
                        </a>
                        <span className="ml-auto text-xs text-muted">
                          {e.status} · {tanggal(e.startAt, { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">Belum ada event.</p>
                )}
              </Card>

              <Card className="p-5">
                <CardTitle>Riwayat audit</CardTitle>
                {o.history.length ? (
                  <ol className="mt-3 flex flex-col gap-3 text-sm">
                    {o.history.map((h) => (
                      <li key={h.id} className="border-l-2 border-line pl-3">
                        <p className="font-semibold">{ACTION_LABEL[h.action] ?? h.action}</p>
                        <p className="text-xs text-muted">
                          {h.actor ?? 'Sistem'} · {tanggal(h.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                        </p>
                        {h.data?.note && <p className="mt-1 text-ink/80">“{h.data.note}”</p>}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-muted">Belum ada catatan.</p>
                )}
              </Card>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}

function Row({ k, v }: { k: string; v: string | null | undefined }) {
  return (
    <>
      <dt className="text-muted">{k}</dt>
      <dd className="min-w-0 break-words">{v || '—'}</dd>
    </>
  )
}

const norm = (s: string) => s.toLowerCase().replace(/\b(pt|cv|yayasan|tbk)\b|[^a-z0-9]/g, '')
const namesMatch = (account: string, ...names: string[]) => names.some((n) => norm(n) === norm(account))

const DECISION: Record<Decision, { title: string; confirm: string; status?: OrganizerStatus; needsNote: boolean; danger?: boolean; done: string }> = {
  verify: { title: 'Verifikasi penyelenggara', confirm: 'Ya, verifikasi', status: 'active', needsNote: false, done: 'Penyelenggara terverifikasi. Event mereka kini bisa diterbitkan.' },
  reject: { title: 'Tolak pendaftaran', confirm: 'Tolak pendaftaran', status: 'suspended', needsNote: true, danger: true, done: 'Pendaftaran ditolak.' },
  suspend: { title: 'Bekukan penyelenggara', confirm: 'Bekukan', status: 'suspended', needsNote: true, danger: true, done: 'Penyelenggara dibekukan. Dasbor mereka kini hanya bisa dibaca.' },
  reactivate: { title: 'Aktifkan kembali', confirm: 'Aktifkan kembali', status: 'active', needsNote: false, done: 'Penyelenggara aktif kembali.' },
  fee: { title: 'Ubah potongan platform', confirm: 'Simpan potongan', needsNote: false, done: 'Potongan platform diperbarui.' },
}

function DecisionForm({ org, decision, onCancel, onDone }: { org: AdminOrganizerDetail; decision: Decision; onCancel: () => void; onDone: (msg: string) => void }) {
  const cfg = DECISION[decision]
  const showFee = decision === 'verify' || decision === 'fee'
  const [feeType, setFeeType] = useState(org.platformFeeType)
  const [feeValue, setFeeValue] = useState(String(org.platformFeeValue))
  const [note, setNote] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const value = Number(feeValue)
  const feeInvalid = showFee && (!Number.isFinite(value) || value < 0 || (feeType === 'percent' && value > 100) || feeValue.trim() === '')
  const noteInvalid = cfg.needsNote && note.trim().length < 10
  const needsCheck = decision === 'verify'

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || feeInvalid || noteInvalid || (needsCheck && !checked)) return
    setBusy(true)
    setError(undefined)
    try {
      await api(`/admin/organizers/${org.id}`, {
        method: 'PATCH',
        body: {
          ...(cfg.status && { status: cfg.status }),
          ...(showFee && { platformFeeType: feeType, platformFeeValue: value }),
          ...(note.trim() && { note: note.trim() }),
        },
      })
      onDone(cfg.done)
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className={cn('p-5 ring-2', cfg.danger ? 'ring-danger/30' : 'ring-brand-600/30')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <CardTitle>{cfg.title}</CardTitle>
        {error && <Alert>{error}</Alert>}

        {showFee && (
          <div className="grid grid-cols-[auto_1fr] items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fee-type" className="text-sm font-semibold">
                Jenis potongan
              </label>
              <select
                id="fee-type"
                value={feeType}
                onChange={(e) => setFeeType(e.target.value as 'percent' | 'flat')}
                className="h-11 rounded-xl bg-surface px-3 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
              >
                <option value="percent">Persen</option>
                <option value="flat">Rupiah/tiket</option>
              </select>
            </div>
            <Input
              label={feeType === 'percent' ? 'Nilai (%)' : 'Nilai (Rp)'}
              type="number"
              min={0}
              max={feeType === 'percent' ? 100 : undefined}
              step={feeType === 'percent' ? 0.01 : 500}
              value={feeValue}
              onChange={(e) => setFeeValue(e.target.value)}
              error={feeInvalid ? (feeType === 'percent' ? 'Isi 0–100' : 'Isi angka ≥ 0') : undefined}
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="decision-note" className="text-sm font-semibold">
            {cfg.needsNote ? 'Alasan *' : 'Catatan (opsional)'}
          </label>
          <textarea
            id="decision-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={cfg.needsNote ? 'Tulis alasan yang jelas (minimal 10 karakter). Tercatat di riwayat audit.' : 'mis. Dokumen dicek lewat WhatsApp'}
            className="rounded-xl bg-surface px-3.5 py-2.5 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
          />
          {cfg.needsNote && note.length > 0 && noteInvalid && <p className="text-xs text-danger">Minimal 10 karakter</p>}
        </div>

        {needsCheck && (
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 size-4 accent-brand-600" />
            <span>Saya sudah memeriksa identitas pemilik, kontak resmi, dan keaslian penyelenggara ini.</span>
          </label>
        )}

        <div className="flex gap-2">
          <Button type="submit" variant={cfg.danger ? 'danger' : 'primary'} disabled={busy || feeInvalid || noteInvalid || (needsCheck && !checked)} icon={busy ? <Spinner /> : undefined}>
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

function DocumentsCard({ docs, onChanged }: { docs: OrgDocument[]; onChanged: () => void }) {
  return (
    <Card className="p-5">
      <CardTitle className="flex items-center gap-2">
        <FileLock2 className="size-4" /> Dokumen ({docs.length})
      </CardTitle>
      <p className="mt-1 text-xs text-muted">Terenkripsi. Setiap kali dibuka tercatat di riwayat audit atas nama Anda.</p>
      {docs.length ? (
        <ul className="mt-3 divide-y divide-line text-sm">
          {docs.map((doc) => (
            <DocItem key={doc.id} doc={doc} onChanged={onChanged} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">Penyelenggara belum mengunggah dokumen.</p>
      )}
    </Card>
  )
}

function DocItem({ doc, onChanged }: { doc: OrgDocument; onChanged: () => void }) {
  const [busy, setBusy] = useState<'open' | 'review' | null>(null)
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string>()

  async function view() {
    setBusy('open')
    setError(undefined)
    try {
      await openDocument(doc.id)
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(null)
    }
  }
  async function review(status: 'accepted' | 'rejected') {
    setBusy('review')
    setError(undefined)
    try {
      await api(`/admin/documents/${doc.id}`, { method: 'PATCH', body: { status, ...(note.trim() && { note: note.trim() }) } })
      setRejecting(false)
      onChanged()
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{DOC_LABEL[doc.type]}</p>
          <p className="truncate text-xs text-muted">
            {doc.fileName} · {fileSize(doc.sizeBytes)}
            {doc.event && ` · ${doc.event}`} · {tanggal(doc.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </p>
          {doc.reviewNote && <p className="mt-0.5 text-xs text-muted">“{doc.reviewNote}”</p>}
        </div>
        <Badge className="ml-auto shrink-0" tone={REVIEW[doc.reviewStatus].tone}>
          {REVIEW[doc.reviewStatus].label}
        </Badge>
      </div>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button size="sm" variant="secondary" icon={busy === 'open' ? <Spinner /> : <Eye className="size-4" />} onClick={view} disabled={!!busy}>
          Lihat
        </Button>
        {doc.reviewStatus !== 'accepted' && (
          <Button size="sm" icon={<BadgeCheck className="size-4" />} onClick={() => review('accepted')} disabled={!!busy}>
            Setujui
          </Button>
        )}
        {doc.reviewStatus !== 'rejected' && !rejecting && (
          <Button size="sm" variant="ghost" onClick={() => setRejecting(true)} disabled={!!busy}>
            Tolak
          </Button>
        )}
      </div>
      {rejecting && (
        <div className="mt-2 flex gap-2">
          <Input aria-label="Alasan penolakan" placeholder="Alasan (mis. foto buram, nama tidak sesuai)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="w-full" />
          <Button size="sm" variant="danger" className="h-11" onClick={() => review('rejected')} disabled={!!busy || note.trim().length < 5}>
            Tolak
          </Button>
        </div>
      )}
    </li>
  )
}

function BankCard({ org, onChanged }: { org: AdminOrganizerDetail; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const proofOk = org.documents.some(
    (x) => x.type === 'bank_proof' && x.reviewStatus === 'accepted' && (!org.bankUpdatedAt || x.createdAt >= org.bankUpdatedAt),
  )
  async function verify() {
    setBusy(true)
    setError(undefined)
    try {
      await api(`/admin/organizers/${org.id}/bank/verify`, { method: 'POST', body: {} })
      onChanged()
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="p-5">
      <CardTitle className="flex items-center gap-2">
        <Landmark className="size-4" /> Rekening pencairan
      </CardTitle>
      {!org.bankAccountNumberMasked ? (
        <p className="mt-2 text-sm text-muted">Belum diisi.</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">
              {org.bankName} {org.bankAccountNumberMasked}
            </span>
            <span className="text-muted">a.n. {org.bankAccountName}</span>
            {org.bankVerifiedAt ? (
              <Badge tone="success" className="ml-auto">
                Terverifikasi
              </Badge>
            ) : (
              <Badge tone="warning" className="ml-auto">
                Belum diverifikasi
              </Badge>
            )}
          </div>
          {org.bankUpdatedAt && <p className="mt-1 text-xs text-muted">Terakhir diganti {tanggal(org.bankUpdatedAt, { dateStyle: 'medium', timeStyle: 'short' })}</p>}
          {org.bankAccountName && !namesMatch(org.bankAccountName, org.name, ...(org.legalName ? [org.legalName] : [])) && (
            <Alert tone="warning" className="mt-3">
              Nama pemilik rekening berbeda dari nama penyelenggara/badan hukum. Pastikan lewat bukti rekening sebelum memverifikasi.
            </Alert>
          )}
          {!org.bankVerifiedAt && (
            <div className="mt-3">
              {error && <Alert className="mb-2">{error}</Alert>}
              <Button size="sm" onClick={verify} disabled={busy || !proofOk} icon={busy ? <Spinner /> : <BadgeCheck className="size-4" />}>
                Verifikasi rekening
              </Button>
              {!proofOk && <p className="mt-1.5 text-xs text-muted">Butuh bukti rekening yang disetujui dan diunggah setelah perubahan rekening terakhir.</p>}
            </div>
          )}
        </>
      )}
    </Card>
  )
}
