import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Lock, Plus, Save, Send, Trash2 } from 'lucide-react'
import { FormFieldInput } from '@/components/FormFieldInput'
import type { AnswerValue } from '@/components/form-fields'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardDescription, CardTitle, Input } from '@/components/ui'
import { api, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { tanggal } from '@/lib/format'
import type { OrganizerEventDetail } from '@/lib/preview'
import type { FieldType, FormField } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

/** Jenis kolom yang bisa ditambahkan penyelenggara (sama dengan FIELD_TYPES di services, tanpa unggah berkas). */
const TYPES: { type: FieldType; label: string; hint: string }[] = [
  { type: 'text', label: 'Teks singkat', hint: 'Nama komunitas, kota, dsb.' },
  { type: 'textarea', label: 'Teks panjang', hint: 'Catatan, riwayat penyakit' },
  { type: 'number', label: 'Angka', hint: 'Target waktu, jumlah' },
  { type: 'date', label: 'Tanggal', hint: '' },
  { type: 'email', label: 'Email', hint: '' },
  { type: 'phone', label: 'No. HP / WhatsApp', hint: '' },
  { type: 'nik', label: 'NIK (16 digit)', hint: 'Divalidasi otomatis' },
  { type: 'select', label: 'Pilihan (dropdown)', hint: 'Pilih satu dari daftar' },
  { type: 'radio', label: 'Pilihan (tombol)', hint: 'Pilih satu, semua tampil' },
  { type: 'checkbox', label: 'Pilihan ganda', hint: 'Boleh lebih dari satu' },
  { type: 'boolean', label: 'Persetujuan', hint: 'Centang setuju S&K' },
  { type: 'gender', label: 'Jenis kelamin', hint: 'Pilihan bawaan' },
  { type: 'jersey_size', label: 'Ukuran jersey', hint: 'XS–3XL' },
  { type: 'blood_type', label: 'Golongan darah', hint: 'A, B, AB, O' },
  { type: 'heading', label: 'Judul bagian', hint: 'Pemisah, bukan isian' },
]
const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.type, t.label])) as Record<FieldType, string>
const WITH_OPTIONS: FieldType[] = ['select', 'radio', 'checkbox']
const SYSTEM_KEYS = ['full_name', 'email', 'phone']

interface ApiField extends FormField {
  isSystem?: boolean
}
interface FormState {
  latest: { id: string; version: number; status: 'draft' | 'published' | 'archived'; publishedAt: string | null; fields: ApiField[] } | null
  versions: { id: string; version: number; status: string; publishedAt: string | null }[]
}

type Draft = FormField & { uid: string }

const keyFrom = (label: string, taken: Set<string>) => {
  let base = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50)
  if (!/^[a-z]/.test(base)) base = `kolom_${base}`.replace(/_+$/, '')
  if (base.length < 2) base = 'kolom'
  let k = base
  for (let i = 2; taken.has(k); i++) k = `${base}_${i}`
  return k
}

/** Pembuat formulir pendaftaran event aktif: tambah/ubah/urutkan kolom, pratinjau, simpan draf, terbitkan. */
export default function FormBuilder() {
  const ctx = useDashboard()
  const ev = ctx.event
  const base = ev ? orgPath(ctx, `/events/${ev.id}`) : null
  const form = useApi(base ? `form:${base}` : null, (signal) => api<FormState>(`${base}/form`, { signal }))
  const detail = useApi(base ? `event-detail:${base}` : null, (signal) => api<OrganizerEventDetail>(base!, { signal }))

  if (!ctx.can('org.events.form')) return <p className="text-muted">Anda tidak punya akses ke Formulir pendaftaran.</p>
  if (!ev || !base) return <p className="text-muted">Belum ada event. Buat event dulu di menu Event saya.</p>

  return (
    <div className="mx-auto max-w-[1400px]">
      <p className="text-sm text-muted">{ev.name}</p>
      <h1 className="display mt-1 text-3xl">Formulir pendaftaran</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Tentukan data yang diisi setiap peserta. Nama, email, dan No. WhatsApp wajib ada. Perubahan dibuat sebagai versi baru; pendaftar memakai versi <b>terbit</b> terakhir, jadi data pendaftar lama tetap utuh.
      </p>
      {form.error && !form.data ? (
        <ErrorState className="mt-6" error={form.error} onRetry={form.reload} />
      ) : !form.data || !detail.data ? (
        <Skeleton className="mt-6 h-96" />
      ) : (
        <Builder
          key={`${form.data.latest?.id}:${form.data.latest?.status}`}
          base={base}
          state={form.data}
          categories={detail.data.categories.map((c) => ({ id: c.id, label: `${c.code} · ${c.name}` }))}
          canEdit={ctx.can('org.events.form', 'U')}
          onSaved={form.reload}
        />
      )}
    </div>
  )
}

function Builder({ base, state, categories, canEdit, onSaved }: { base: string; state: FormState; categories: { id: string; label: string }[]; canEdit: boolean; onSaved: () => void }) {
  const initial = (state.latest?.fields ?? []).map(
    (f, i): Draft => ({
      uid: `${f.key}-${i}`,
      key: f.key,
      label: f.label,
      type: f.type,
      required: f.required,
      placeholder: f.placeholder,
      helpText: f.helpText,
      options: f.options,
      validation: f.validation,
      categoryIds: f.categoryIds,
    }),
  )
  const [fields, setFields] = useState<Draft[]>(initial)
  const [saved, setSaved] = useState(() => JSON.stringify(initial))
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({})
  const dirty = JSON.stringify(fields) !== saved
  const latest = state.latest

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const update = (uid: string, patch: Partial<Draft>) => setFields((fs) => fs.map((f) => (f.uid === uid ? { ...f, ...patch } : f)))
  const move = (i: number, d: -1 | 1) =>
    setFields((fs) => {
      const j = i + d
      if (j < 0 || j >= fs.length) return fs
      const next = [...fs]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })

  function add(type: FieldType) {
    const label = TYPE_LABEL[type]
    const taken = new Set(fields.map((f) => f.key))
    const f: Draft = {
      uid: `new-${Date.now().toString(36)}`,
      key: keyFrom(label, taken),
      label,
      type,
      required: type === 'boolean',
      placeholder: null,
      helpText: null,
      options: WITH_OPTIONS.includes(type) ? [{ value: 'pilihan_1', label: 'Pilihan 1' }] : null,
      validation: null,
      categoryIds: null,
    }
    setFields((fs) => [...fs, f])
    setOpen(f.uid)
    setAdding(false)
  }

  async function save(publish: boolean) {
    setBusy(publish ? 'publish' : 'save')
    setError(undefined)
    setNotice(undefined)
    try {
      const body = {
        fields: fields.map(({ uid: _uid, ...f }) => ({
          ...f,
          placeholder: f.placeholder || null,
          helpText: f.helpText || null,
          options: WITH_OPTIONS.includes(f.type) ? f.options : null,
          categoryIds: f.categoryIds?.length ? f.categoryIds : null,
        })),
      }
      if (dirty || latest?.status !== 'draft' || !publish) await api(`${base}/form`, { method: 'PUT', body })
      if (publish) await api(`${base}/form/publish`, { method: 'POST' })
      setSaved(JSON.stringify(fields))
      setNotice(publish ? 'Formulir diterbitkan. Pendaftar baru memakai versi ini.' : 'Draf formulir disimpan. Tekan Terbitkan agar dipakai pendaftar.')
      onSaved()
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-4">
        <Card className="flex flex-wrap items-center gap-3">
          <div className="min-w-48 flex-1 text-sm">
            {latest ? (
              <p>
                Versi {latest.version} · <Badge tone={latest.status === 'published' ? 'success' : 'warning'}>{latest.status === 'published' ? 'Terbit' : 'Draf'}</Badge>
                {latest.publishedAt && <span className="text-muted"> sejak {tanggal(latest.publishedAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>}
              </p>
            ) : (
              <p className="text-muted">Belum ada formulir.</p>
            )}
            {dirty && <p className="mt-1 text-xs text-warning">Ada perubahan yang belum disimpan.</p>}
          </div>
          {canEdit && (
            <>
              <Button variant="secondary" icon={busy === 'save' ? <Spinner /> : <Save className="size-4" />} disabled={!!busy || !dirty} onClick={() => void save(false)}>
                Simpan draf
              </Button>
              <Button icon={busy === 'publish' ? <Spinner /> : <Send className="size-4" />} disabled={!!busy || (!dirty && latest?.status === 'published')} onClick={() => void save(true)}>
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

        <ol className="flex flex-col gap-2">
          {fields.map((f, i) => {
            const system = SYSTEM_KEYS.includes(f.key)
            const isOpen = open === f.uid
            return (
              <li key={f.uid} className={cn('rounded-2xl bg-surface ring-1 ring-line', isOpen && 'ring-2 ring-brand-600')}>
                <div className="flex items-center gap-2 p-3">
                  <button type="button" onClick={() => setOpen(isOpen ? null : f.uid)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-semibold">
                        {system && <Lock className="size-3.5 text-muted" />}
                        <span className="truncate">{f.label}</span>
                        {f.required && f.type !== 'heading' && <span className="text-danger">*</span>}
                      </span>
                      <span className="block text-xs text-muted">
                        {TYPE_LABEL[f.type] ?? f.type} · <code>{f.key}</code>
                        {f.categoryIds?.length ? ` · ${f.categoryIds.length} kategori` : ''}
                      </span>
                    </span>
                    <ChevronDown className={cn('ml-auto size-4 shrink-0 text-muted transition', isOpen && 'rotate-180')} />
                  </button>
                  {canEdit && (
                    <div className="flex shrink-0">
                      <Icon label="Naikkan" disabled={i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp className="size-4" />
                      </Icon>
                      <Icon label="Turunkan" disabled={i === fields.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown className="size-4" />
                      </Icon>
                      {!system && (
                        <Icon label="Hapus kolom" danger onClick={() => setFields((fs) => fs.filter((x) => x.uid !== f.uid))}>
                          <Trash2 className="size-4" />
                        </Icon>
                      )}
                    </div>
                  )}
                </div>
                {isOpen && (
                  <div className="flex flex-col gap-3 border-t border-line p-4">
                    {system && <p className="text-xs text-muted">Kolom sistem: wajib diisi dan tidak bisa dihapus. Label, contoh isian, dan teks bantuan tetap bisa diubah.</p>}
                    <Input label="Label" value={f.label} maxLength={200} disabled={!canEdit} onChange={(e) => update(f.uid, { label: e.target.value })} />
                    {!system && (
                      <Input
                        label="Kunci data"
                        value={f.key}
                        maxLength={60}
                        disabled={!canEdit}
                        hint="Nama kolom di ekspor CSV. Huruf kecil, angka, garis bawah."
                        onChange={(e) => update(f.uid, { key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
                        error={/^[a-z][a-z0-9_]{1,59}$/.test(f.key) ? (fields.some((x) => x.uid !== f.uid && x.key === f.key) ? 'Kunci sudah dipakai kolom lain' : undefined) : 'Diawali huruf, minimal 2 karakter'}
                      />
                    )}
                    {f.type !== 'heading' && (
                      <>
                        <label className="flex items-center gap-2 text-sm font-semibold">
                          <input type="checkbox" className="size-4 accent-brand-600" checked={f.required} disabled={!canEdit || system} onChange={(e) => update(f.uid, { required: e.target.checked })} />
                          Wajib diisi
                        </label>
                        {!['boolean', 'radio', 'checkbox', 'gender', 'blood_type', 'jersey_size'].includes(f.type) && (
                          <Input label="Contoh isian" value={f.placeholder ?? ''} maxLength={200} disabled={!canEdit} onChange={(e) => update(f.uid, { placeholder: e.target.value })} />
                        )}
                        <Input label="Teks bantuan" value={f.helpText ?? ''} maxLength={500} disabled={!canEdit} onChange={(e) => update(f.uid, { helpText: e.target.value })} />
                      </>
                    )}
                    {WITH_OPTIONS.includes(f.type) && <OptionsEditor options={f.options ?? []} disabled={!canEdit} onChange={(options) => update(f.uid, { options })} />}
                    {f.type === 'number' && (
                      <div className="grid grid-cols-2 gap-3">
                        <Input label="Minimal" type="number" value={f.validation?.min ?? ''} disabled={!canEdit} onChange={(e) => update(f.uid, { validation: { ...f.validation, min: e.target.value === '' ? undefined : Number(e.target.value) } })} />
                        <Input label="Maksimal" type="number" value={f.validation?.max ?? ''} disabled={!canEdit} onChange={(e) => update(f.uid, { validation: { ...f.validation, max: e.target.value === '' ? undefined : Number(e.target.value) } })} />
                      </div>
                    )}
                    {!system && categories.length > 1 && f.type !== 'heading' && (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-sm font-semibold">Tampil untuk kategori</span>
                        <div className="flex flex-wrap gap-2">
                          {categories.map((c) => {
                            const on = f.categoryIds?.includes(c.id) ?? false
                            return (
                              <button
                                key={c.id}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => update(f.uid, { categoryIds: on ? (f.categoryIds ?? []).filter((x) => x !== c.id) : [...(f.categoryIds ?? []), c.id] })}
                                className={cn('rounded-full px-3 py-1 text-xs font-semibold ring-1', on ? 'bg-brand-600 text-white ring-brand-600' : 'ring-line hover:bg-paper')}
                              >
                                {c.label}
                              </button>
                            )
                          })}
                        </div>
                        <span className="text-xs text-muted">Tidak ada yang dipilih = semua kategori.</span>
                      </div>
                    )}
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
                <CardTitle>Tambah kolom</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
                  Batal
                </Button>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {TYPES.map((t) => (
                  <button key={t.type} type="button" onClick={() => add(t.type)} className="rounded-xl p-3 text-left ring-1 ring-line transition hover:bg-brand-50 hover:ring-brand-200">
                    <span className="block text-sm font-semibold">{t.label}</span>
                    {t.hint && <span className="block text-xs text-muted">{t.hint}</span>}
                  </button>
                ))}
              </div>
            </Card>
          ) : (
            <Button variant="secondary" className="self-start" icon={<Plus className="size-4" />} onClick={() => setAdding(true)} disabled={fields.length >= 80}>
              Tambah kolom
            </Button>
          ))}
      </div>

      <div>
        <div className="sticky top-24">
          <Card className="max-h-[calc(100vh-8rem)] overflow-y-auto">
            <CardTitle>Pratinjau</CardTitle>
            <CardDescription>Tampilan formulir untuk satu peserta.</CardDescription>
            <div className="mt-4 flex flex-col gap-4">
              {fields.map((f) => (
                <FormFieldInput key={f.uid} field={f} value={answers[f.key] ?? (f.type === 'checkbox' ? [] : f.type === 'boolean' ? false : '')} onChange={(v) => setAnswers((a) => ({ ...a, [f.key]: v }))} />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function OptionsEditor({ options, disabled, onChange }: { options: { value: string; label: string }[]; disabled: boolean; onChange: (o: { value: string; label: string }[]) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">Pilihan</span>
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            className="h-10 flex-1 rounded-xl bg-surface px-3 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
            value={o.label}
            maxLength={200}
            disabled={disabled}
            onChange={(e) => {
              const label = e.target.value
              const value = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 100) || `pilihan_${i + 1}`
              onChange(options.map((x, j) => (j === i ? { label, value } : x)))
            }}
          />
          {!disabled && options.length > 1 && (
            <button type="button" onClick={() => onChange(options.filter((_, j) => j !== i))} className="rounded-lg p-2 text-muted hover:text-danger" aria-label="Hapus pilihan">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      ))}
      {!disabled && options.length < 100 && (
        <Button type="button" size="sm" variant="ghost" className="self-start" icon={<Plus className="size-4" />} onClick={() => onChange([...options, { value: `pilihan_${options.length + 1}`, label: `Pilihan ${options.length + 1}` }])}>
          Tambah pilihan
        </Button>
      )}
    </div>
  )
}

function Icon({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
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
