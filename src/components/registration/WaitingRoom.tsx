import { Hourglass, Users } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { Alert, Spinner } from '@/components/States'
import { friendlyMessage } from '@/lib/api'
import { sisaWaktu } from '@/lib/format'
import type { useQueue } from './useQueue'

/** Tampilan ruang tunggu: ambil nomor → posisi & perkiraan waktu → giliran tiba. */
export function WaitingRoom({ queue, eventName }: { queue: ReturnType<typeof useQueue>; eventName: string }) {
  const s = queue.state

  if (!queue.waiting) {
    return (
      <Card className="flex flex-col gap-4">
        <span className="grid size-12 place-items-center rounded-2xl bg-accent-50 text-accent-600">
          <Users className="size-6" />
        </span>
        <div>
          <p className="display text-2xl">Pendaftaran sedang ramai</p>
          <p className="mt-1 text-sm text-muted">
            Supaya adil dan server tetap lancar, pendaftar {eventName} masuk bergiliran sesuai urutan antrean.
          </p>
        </div>
        {queue.error != null && <Alert>{friendlyMessage(queue.error)}</Alert>}
        <Button size="lg" variant="accent" onClick={() => void queue.join()} disabled={queue.joining}>
          {queue.joining ? <Spinner /> : null} Ambil nomor antrean
        </Button>
        <p className="text-xs text-muted">Nomor tersimpan di browser ini. Jangan buka banyak tab — tiap tab tetap satu nomor.</p>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col gap-5 overflow-hidden p-0" aria-live="polite">
      <div className="bg-brand-900 px-6 pt-6 pb-5 text-white">
        <p className="flex items-center gap-2 text-sm text-white/70">
          <Hourglass className="size-4 animate-pulse" /> Anda dalam antrean
        </p>
        <p className="mt-3 text-sm text-white/70">Nomor antrean</p>
        <p className="display text-6xl leading-none tabular-nums">{s?.position?.toLocaleString('id-ID') ?? '…'}</p>
      </div>
      <div className="flex flex-col gap-4 px-6 pb-6">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-paper p-3">
            <p className="text-muted">Di depan Anda</p>
            <p className="text-xl font-extrabold tabular-nums">{s?.ahead?.toLocaleString('id-ID') ?? '…'}</p>
          </div>
          <div className="rounded-xl bg-paper p-3">
            <p className="text-muted">Perkiraan</p>
            <p className="text-xl font-extrabold">{s?.etaSeconds != null ? sisaWaktu(s.etaSeconds) : '…'}</p>
          </div>
        </div>
        <div>
          <div className="h-2.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent-500 transition-all duration-700" style={{ width: `${Math.max(queue.progress * 100, 4)}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">Halaman ini diperbarui otomatis. Tetap buka halaman ini — formulir terbuka sendiri saat giliran Anda tiba.</p>
        </div>
        {queue.error != null && <Alert tone="warning">{friendlyMessage(queue.error)} Mencoba lagi…</Alert>}
      </div>
    </Card>
  )
}
