import { useRef, useState, type FormEvent } from 'react'
import { CheckCircle2, QrCode, XCircle } from 'lucide-react'
import { Button, Card, CardTitle } from '@/components/ui'
import { Spinner } from '@/components/States'
import { api, ApiError, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { orgPath, useDashboard } from '@/layouts/dashboard'

interface Info {
  name: string
  bibNumber: string | null
  category: string
  jerseySize: string | null
}
type Result = { ok: true; info: Info } | { ok: false; message: string; info?: Info }

/**
 * Pengambilan race pack. Kolom input menerima ketikan maupun pemindai QR/barcode USB
 * (pemindai "mengetik" kode lalu menekan Enter).
 */
export default function Checkin() {
  const ctx = useDashboard()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<(Result & { code: string; at: Date })[]>([])
  const input = useRef<HTMLInputElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const c = code.trim()
    if (!c || !ctx.event) return
    setBusy(true)
    let r: Result
    try {
      const info = await api<Info & { ok: true }>(orgPath(ctx, `/events/${ctx.event.id}/checkin`), { method: 'POST', body: { code: c } })
      r = { ok: true, info }
    } catch (err) {
      r = { ok: false, message: friendlyMessage(err), info: err instanceof ApiError ? (err.details as Info | undefined) : undefined }
    }
    setHistory((h) => [{ ...r, code: c, at: new Date() }, ...h].slice(0, 20))
    setCode('')
    setBusy(false)
    input.current?.focus()
  }

  const last = history[0]

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="flex flex-col gap-6">
        <div>
          <p className="text-sm text-muted">{ctx.event?.name}</p>
          <h1 className="display mt-1 text-3xl">Check-in race pack</h1>
        </div>
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label htmlFor="code" className="text-sm font-semibold">
              Pindai QR e-tiket atau ketik nomor BIB
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <QrCode className="pointer-events-none absolute top-3 left-3 size-5 text-muted" />
                <input
                  id="code"
                  ref={input}
                  autoFocus
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Kode tiket / BIB"
                  className="h-11 w-full rounded-xl bg-surface pr-3 pl-10 font-mono text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
                />
              </div>
              <Button type="submit" disabled={busy || !code.trim()}>
                {busy ? <Spinner /> : 'Proses'}
              </Button>
            </div>
          </form>
        </Card>
        {last && (
          <Card className={cn('flex items-start gap-4', last.ok ? 'bg-success/5 ring-success/25' : 'bg-danger/5 ring-danger/25')} aria-live="polite">
            {last.ok ? <CheckCircle2 className="size-10 shrink-0 text-success" /> : <XCircle className="size-10 shrink-0 text-danger" />}
            <div>
              <p className="text-lg font-extrabold">{last.ok ? 'Serahkan race pack' : 'Jangan serahkan'}</p>
              {last.info && (
                <p className="mt-1">
                  <b>{last.info.name}</b> · {last.info.category} · BIB <span className="font-mono">{last.info.bibNumber ?? '—'}</span>
                  {last.info.jerseySize && (
                    <>
                      {' '}
                      · jersey <b>{last.info.jerseySize}</b>
                    </>
                  )}
                </p>
              )}
              {!last.ok && <p className="mt-1 text-sm text-muted">{last.message}</p>}
            </div>
          </Card>
        )}
      </div>
      <Card className="self-start">
        <CardTitle>Riwayat sesi ini</CardTitle>
        {history.length ? (
          <ul className="mt-3 divide-y divide-line text-sm">
            {history.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-2">
                  {h.ok ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-danger" />}
                  {h.info?.name ?? <span className="font-mono">{h.code}</span>}
                </span>
                <span className="text-xs text-muted">{h.at.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Belum ada yang dipindai.</p>
        )}
      </Card>
    </div>
  )
}
