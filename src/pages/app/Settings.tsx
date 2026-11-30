import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { BadgeCheck, Landmark, ShieldAlert } from 'lucide-react'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardDescription, CardTitle, Input } from '@/components/ui'
import { api, ApiError, friendlyMessage } from '@/lib/api'
import { tanggal } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

interface Profile {
  id: string
  name: string
  legalName: string | null
  email: string
  phone: string | null
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumberMasked: string | null
  bankVerifiedAt: string | null
  bankUpdatedAt: string | null
  myRole: 'owner' | 'member'
}

export default function Settings() {
  const ctx = useDashboard()
  const p = useApi(orgPath(ctx), (signal) => api<Profile>(orgPath(ctx), { signal }))

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm text-muted">{ctx.org.name}</p>
      <h1 className="display mt-1 text-3xl">Pengaturan</h1>
      {p.error && !p.data ? (
        <ErrorState className="mt-6" error={p.error} onRetry={p.reload} />
      ) : !p.data ? (
        <Skeleton className="mt-6 h-72" />
      ) : (
        <BankCard profile={p.data} onSaved={p.reload} />
      )}
    </div>
  )
}

function BankCard({ profile, onSaved }: { profile: Profile; onSaved: () => void }) {
  const ctx = useDashboard()
  const owner = profile.myRole === 'owner'
  const [editing, setEditing] = useState(!profile.bankAccountNumberMasked)
  const [f, setF] = useState({ bankName: profile.bankName ?? '', bankAccountName: profile.bankAccountName ?? '', bankAccountNumber: '', currentPassword: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<string>()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const numberOk = /^\d{5,30}$/.test(f.bankAccountNumber)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !numberOk || !f.currentPassword) return
    setBusy(true)
    setError(undefined)
    try {
      await api(orgPath(ctx), {
        method: 'PATCH',
        body: { bankName: f.bankName.trim(), bankAccountName: f.bankAccountName.trim(), bankAccountNumber: f.bankAccountNumber, currentPassword: f.currentPassword },
      })
      setDone('Rekening disimpan. Unggah bukti rekening agar tim Nolaid bisa memverifikasinya sebelum pencairan.')
      setEditing(false)
      setF((s) => ({ ...s, bankAccountNumber: '', currentPassword: '' }))
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError && err.status === 403 && err.code === 'FORBIDDEN' ? err.message : friendlyMessage(err))
      setF((s) => ({ ...s, currentPassword: '' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mt-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Landmark className="size-5" />
        </span>
        <div>
          <CardTitle>Rekening pencairan</CardTitle>
          <CardDescription>Nomor rekening disimpan terenkripsi dan hanya ditampilkan 4 digit terakhir.</CardDescription>
        </div>
      </div>

      {done && <Alert tone="success" className="mt-4">{done}</Alert>}

      {profile.bankAccountNumberMasked && !editing && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-paper p-4 text-sm ring-1 ring-line">
          <div>
            <p className="font-bold">
              {profile.bankName} {profile.bankAccountNumberMasked}
            </p>
            <p className="text-muted">a.n. {profile.bankAccountName}</p>
          </div>
          {profile.bankVerifiedAt ? (
            <Badge tone="success" className="ml-auto">
              <BadgeCheck className="size-3.5" /> Terverifikasi {tanggal(profile.bankVerifiedAt, { day: 'numeric', month: 'short', year: 'numeric' })}
            </Badge>
          ) : (
            <Badge tone="warning" className="ml-auto">
              Menunggu verifikasi Nolaid
            </Badge>
          )}
        </div>
      )}
      {profile.bankAccountNumberMasked && !profile.bankVerifiedAt && !editing && (
        <p className="mt-3 text-sm text-muted">
          Pencairan dana terbuka setelah rekening diverifikasi.{' '}
          <Link to="/app/dokumen" className="font-semibold text-brand-600 hover:underline">
            Unggah bukti rekening
          </Link>
        </p>
      )}

      {!owner ? (
        <p className="mt-5 text-sm text-muted">Hanya pemilik penyelenggara yang bisa mengubah rekening.</p>
      ) : !editing ? (
        <Button variant="secondary" className="mt-5" onClick={() => { setEditing(true); setDone(undefined) }}>
          Ganti rekening
        </Button>
      ) : (
        <form onSubmit={submit} className="mt-5 flex flex-col gap-4" autoComplete="off">
          {error && <Alert>{error}</Alert>}
          {profile.bankAccountNumberMasked && (
            <Alert tone="warning">
              <span className="inline-flex items-start gap-2">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                Mengganti rekening membatalkan verifikasi sebelumnya. Pencairan dana tertahan sampai Nolaid memverifikasi rekening baru.
              </span>
            </Alert>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nama bank" value={f.bankName} onChange={set('bankName')} maxLength={100} placeholder="mis. Bank Kalsel" required />
            <Input label="Nama pemilik rekening" value={f.bankAccountName} onChange={set('bankAccountName')} maxLength={150} hint="Sebaiknya sama dengan nama penyelenggara/badan hukum" required />
          </div>
          <Input
            label="Nomor rekening"
            inputMode="numeric"
            value={f.bankAccountNumber}
            onChange={(e) => setF((s) => ({ ...s, bankAccountNumber: e.target.value.replace(/\D/g, '') }))}
            maxLength={30}
            error={f.bankAccountNumber && !numberOk ? '5–30 digit angka' : undefined}
            required
          />
          <Input label="Kata sandi akun Anda" type="password" autoComplete="current-password" value={f.currentPassword} onChange={set('currentPassword')} hint="Konfirmasi bahwa ini benar-benar Anda" required />
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || !numberOk || !f.currentPassword || f.bankName.trim().length < 2 || f.bankAccountName.trim().length < 3} icon={busy ? <Spinner /> : undefined}>
              Simpan rekening
            </Button>
            {profile.bankAccountNumberMasked && (
              <Button type="button" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
                Batal
              </Button>
            )}
          </div>
        </form>
      )}
    </Card>
  )
}
