import { useEffect, useState } from 'react'
import { Hourglass } from 'lucide-react'
import { Button, Card, CardDescription, CardTitle } from '@/components/ui'
import { Alert, Spinner } from '@/components/States'
import { api, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { tanggal } from '@/lib/format'
import type { WaitingRoomStats } from '@/lib/types'
import { useApi } from '@/lib/useApi'

/**
 * Kontrol ruang tunggu untuk war tiket (PUT …/waiting-room). Penerimaan dimulai saat
 * pendaftaran dibuka; laju bisa diubah selama war berlangsung tanpa mengacak urutan.
 */
export function WaitingRoomPanel({ base, canManage }: { base: string; canManage: boolean }) {
  const stats = useApi(base, (signal) => api<WaitingRoomStats>(`${base}/waiting-room`, { signal }))
  const [rate, setRate] = useState(600)
  const [minutes, setMinutes] = useState(15)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>()
  const s = stats.data

  useEffect(() => {
    if (s?.admitPerMinute) setRate(s.admitPerMinute)
    if (s?.passMinutes) setMinutes(s.passMinutes)
  }, [s?.admitPerMinute, s?.passMinutes])

  // Saat aktif, angka antrean diperbarui tiap 5 detik
  useEffect(() => {
    if (!s?.enabled) return
    const t = setInterval(stats.reload, 5000)
    return () => clearInterval(t)
  }, [s?.enabled, stats.reload])

  async function save(enabled: boolean) {
    setSaving(true)
    setError(undefined)
    try {
      await api(`${base}/waiting-room`, { method: 'PUT', body: { enabled, admitPerMinute: rate, passMinutes: minutes } })
      stats.reload()
    } catch (e) {
      setError(e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Hourglass className="size-4" /> Ruang tunggu (war tiket)
          </CardTitle>
          <CardDescription>Pendaftar masuk bergiliran supaya server tetap lancar saat ribuan orang mendaftar bersamaan.</CardDescription>
        </div>
        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', s?.enabled ? 'bg-success/10 text-success' : 'bg-ink/5 text-muted')}>{s?.enabled ? 'Aktif' : 'Mati'}</span>
      </div>

      {s && !s.available ? (
        <Alert tone="warning" className="mt-4">
          Ruang tunggu membutuhkan Redis di server (REDIS_URL). Hubungi tim Nolaid.
        </Alert>
      ) : (
        <>
          {s?.enabled && (
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
              {[
                ['Mengantre', s.waiting ?? 0],
                ['Sudah masuk', s.admitted ?? 0],
                ['Total nomor', s.joined],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-paper p-3">
                  <p className="display text-2xl tabular-nums">{Number(v).toLocaleString('id-ID')}</p>
                  <p className="text-xs text-muted">{l}</p>
                </div>
              ))}
            </div>
          )}
          {s?.enabled && s.startsAt && new Date(s.startsAt) > new Date() && (
            <p className="mt-3 text-sm text-muted">Penerimaan dimulai {tanggal(s.startsAt, { dateStyle: 'medium', timeStyle: 'short' })} WITA.</p>
          )}
          {canManage && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Masuk per menit
                <input type="number" min={1} value={rate} onChange={(e) => setRate(Math.max(1, Number(e.target.value)))} className="h-10 rounded-xl px-3 ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none" />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Waktu mengisi formulir (menit)
                <input type="number" min={1} max={120} value={minutes} onChange={(e) => setMinutes(Math.min(120, Math.max(1, Number(e.target.value))))} className="h-10 rounded-xl px-3 ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none" />
              </label>
            </div>
          )}
          {error != null && (
            <Alert className="mt-3" tone="danger">
              {friendlyMessage(error)}
            </Alert>
          )}
          {canManage && (
            <div className="mt-4 flex flex-wrap gap-2">
              {s?.enabled ? (
                <>
                  <Button size="sm" onClick={() => void save(true)} disabled={saving}>
                    {saving && <Spinner />} Simpan laju
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void save(false)} disabled={saving}>
                    Matikan
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="accent" onClick={() => void save(true)} disabled={saving || !s}>
                  {saving && <Spinner />} Aktifkan ruang tunggu
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  )
}
