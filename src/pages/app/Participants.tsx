import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react'
import { ParticipantTable } from '@/components/dashboard/ParticipantTable'
import { Button, Card } from '@/components/ui'
import { Alert } from '@/components/States'
import { apiPage, download, friendlyMessage } from '@/lib/api'
import type { Participant } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

const PER_PAGE = 25

/** Daftar peserta event aktif: cari nama/email/BIB/kode pesanan, filter status, ekspor CSV. */
export default function Participants() {
  const ctx = useDashboard()
  const base = ctx.event ? orgPath(ctx, `/events/${ctx.event.id}`) : null
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [exportError, setExportError] = useState<unknown>()

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [text])

  const list = useApi(base && `${base}/participants?${q}|${status}|${page}`, (signal) =>
    apiPage<Participant>(`${base}/participants`, { query: { q, status, page, perPage: PER_PAGE }, signal }),
  )
  const total = list.data?.meta.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PER_PAGE))

  if (!ctx.event) return <p className="text-muted">Belum ada event.</p>

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{ctx.event.name}</p>
          <h1 className="display mt-1 text-3xl">Peserta</h1>
        </div>
        {ctx.can('org.participants.export') && (
          <Button
            variant="secondary"
            icon={<Download className="size-4" />}
            onClick={() => {
              setExportError(undefined)
              download(`${base}/participants.csv`, `peserta-${ctx.event!.slug}.csv`, { q, status }).catch(setExportError)
            }}
          >
            Ekspor CSV
          </Button>
        )}
      </div>
      {exportError != null && <Alert className="mt-4">{friendlyMessage(exportError)}</Alert>}

      <div className="mt-6 flex flex-wrap gap-3">
        <label className="relative flex max-w-md min-w-60 flex-1 items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cari nama, email, nomor BIB, atau kode pesanan"
            className="h-10 w-full rounded-xl bg-surface pr-4 pl-9 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
          />
        </label>
        <select
          aria-label="Status peserta"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
          className="h-10 rounded-xl bg-surface px-3 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
        >
          <option value="">Semua status</option>
          <option value="confirmed">Terkonfirmasi (lunas)</option>
          <option value="pending">Menunggu bayar</option>
          <option value="cancelled">Batal</option>
        </select>
      </div>

      <Card className="mt-4 overflow-hidden p-0 pt-2">
        <ParticipantTable rows={list.data?.data} error={list.error} onRetry={list.reload} />
        <div className="flex items-center justify-between border-t border-line px-6 py-3 text-sm text-muted">
          <span>{total.toLocaleString('id-ID')} peserta</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Halaman sebelumnya">
              <ChevronLeft className="size-4" />
            </Button>
            <span>
              {page} / {pages}
            </span>
            <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Halaman berikutnya">
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
