import { useState, type FormEvent } from 'react'
import { BadgeCheck, Building2, ShieldCheck } from 'lucide-react'
import { Alert, Spinner } from '@/components/States'
import { Button, Card, Input } from '@/components/ui'
import { api, ApiError, friendlyMessage } from '@/lib/api'
import type { Me, OrganizerApplication, Region } from '@/lib/types'
import { useApi } from '@/lib/useApi'

const STEPS = [
  { icon: Building2, title: 'Isi data penyelenggara', text: 'Nama, kontak resmi, dan wilayah operasional.' },
  { icon: ShieldCheck, title: 'Ditinjau tim Nolaid', text: 'Kami memeriksa identitas dan kontak penyelenggara.' },
  { icon: BadgeCheck, title: 'Terverifikasi', text: 'Event Anda bisa diterbitkan dan menerima pendaftaran.' },
]

/** Pengganti layar "belum terdaftar": akun mendaftarkan penyelenggara sendiri (status menunggu verifikasi). */
export function OrganizerApply({ me, onDone }: { me: Me; onDone: () => void }) {
  const regions = useApi('regions', (signal) => api<Region[]>('/regions', { signal, auth: false }))
  const [f, setF] = useState({ name: '', legalName: '', email: me.email, phone: me.phone ?? '', regionId: '' })
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const errs: Record<string, string> = {}
    if (f.name.trim().length < 3) errs.name = 'Minimal 3 karakter'
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) errs.email = 'Email tidak valid'
    if (f.phone && !/^[0-9+\-\s]{8,20}$/.test(f.phone.trim())) errs.phone = 'Nomor telepon tidak valid'
    setFieldErrors(errs)
    if (Object.keys(errs).length) return

    const body: OrganizerApplication = {
      name: f.name.trim(),
      email: f.email.trim(),
      ...(f.legalName.trim() && { legalName: f.legalName.trim() }),
      ...(f.phone.trim() && { phone: f.phone.trim() }),
      ...(f.regionId && { regionId: Number(f.regionId) }),
    }
    setBusy(true)
    setError(undefined)
    try {
      await api('/organizers', { method: 'POST', body })
      onDone()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VALIDATION_FAILED' && Array.isArray(err.details)) {
        setFieldErrors(Object.fromEntries((err.details as { path: string; message: string }[]).map((d) => [d.path, d.message])))
      }
      // Sudah ada pendaftaran menunggu (mis. dikirim dari tab lain) → muat ulang agar banner status tampil.
      if (err instanceof ApiError && err.code === 'ORGANIZER_PENDING') return onDone()
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 py-6 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h1 className="display text-3xl">Daftarkan penyelenggara</h1>
        <p className="mt-3 text-muted">
          Akun ini belum mengelola penyelenggara event. Isi data di samping. Setelah tim Nolaid memverifikasi, Anda bisa menerbitkan event dan menerima pembayaran peserta.
        </p>
        <ol className="mt-8 flex flex-col gap-5">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="size-5" />
              </span>
              <div>
                <p className="font-bold">
                  {i + 1}. {title}
                </p>
                <p className="text-sm text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-muted">
          Hanya ingin ikut lomba? Anda tidak perlu mendaftar di sini. <a href="/event" className="font-semibold text-brand-600 hover:underline">Lihat event</a>
        </p>
      </div>

      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error && <Alert>{error}</Alert>}
          <Input label="Nama penyelenggara *" value={f.name} onChange={set('name')} maxLength={150} error={fieldErrors.name} placeholder="mis. Borneo Race Management" required />
          <Input label="Nama badan hukum" value={f.legalName} onChange={set('legalName')} maxLength={200} error={fieldErrors.legalName} hint="Opsional — CV/PT/yayasan bila ada" />
          <Input label="Email resmi penyelenggara *" type="email" value={f.email} onChange={set('email')} maxLength={191} error={fieldErrors.email} required />
          <Input label="Telepon / WhatsApp" type="tel" value={f.phone} onChange={set('phone')} maxLength={20} error={fieldErrors.phone} placeholder="08…" />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="org-region" className="text-sm font-semibold">
              Wilayah
            </label>
            <select
              id="org-region"
              value={f.regionId}
              onChange={set('regionId')}
              disabled={!regions.data}
              className="h-11 rounded-xl bg-surface px-3 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
            >
              <option value="">{regions.data ? 'Pilih wilayah' : 'Memuat…'}</option>
              {regions.data?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-brand-600" />
            <span>Saya menyatakan data di atas benar dan saya berwenang mewakili penyelenggara ini.</span>
          </label>
          <Button type="submit" disabled={busy || !agree} icon={busy ? <Spinner /> : undefined}>
            Kirim untuk verifikasi
          </Button>
        </form>
      </Card>
    </div>
  )
}
