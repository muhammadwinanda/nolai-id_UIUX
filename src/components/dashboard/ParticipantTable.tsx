import { Badge } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/States'
import { tanggal } from '@/lib/format'
import type { OrderStatus, Participant } from '@/lib/types'

const PAY: Record<OrderStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  paid: { label: 'Lunas', tone: 'success' },
  pending: { label: 'Menunggu', tone: 'warning' },
  expired: { label: 'Kedaluwarsa', tone: 'danger' },
  failed: { label: 'Gagal', tone: 'danger' },
  cancelled: { label: 'Batal', tone: 'neutral' },
  refunded: { label: 'Refund', tone: 'neutral' },
}

function agoLabel(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'baru saja'
  if (m < 60) return `${m} mnt lalu`
  if (m < 1440) return `${Math.floor(m / 60)} jam lalu`
  return tanggal(iso, { day: 'numeric', month: 'short' })
}

export function ParticipantTable({ rows, error, onRetry }: { rows?: Participant[]; error?: unknown; onRetry?: () => void }) {
  if (error && !rows) return <ErrorState className="m-6 mt-0" error={error} onRetry={onRetry} />
  if (!rows) return <Skeleton className="m-6 mt-0 h-40" />
  if (!rows.length) return <p className="px-6 pb-6 text-sm text-muted">Belum ada pendaftar.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm whitespace-nowrap">
        <thead className="border-y border-line bg-paper text-xs tracking-wide text-muted uppercase">
          <tr>
            <th className="px-6 py-3 font-semibold">BIB</th>
            <th className="px-6 py-3 font-semibold">Nama</th>
            <th className="px-6 py-3 font-semibold">Kategori</th>
            <th className="px-6 py-3 font-semibold">Jersey</th>
            <th className="px-6 py-3 font-semibold">Pesanan</th>
            <th className="px-6 py-3 font-semibold">Pembayaran</th>
            <th className="px-6 py-3 font-semibold">Waktu</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((p) => (
            <tr key={p.id} className="hover:bg-paper/60">
              <td className="px-6 py-4 font-mono font-medium">{p.bibNumber ?? '—'}</td>
              <td className="px-6 py-4">
                <p className="font-semibold">{p.name}</p>
                <p className="text-xs text-muted">{p.email}</p>
              </td>
              <td className="px-6 py-4">
                <Badge tone="brand">{p.category}</Badge> <span className="text-xs text-muted">{p.tier}</span>
              </td>
              <td className="px-6 py-4">{String(p.formData.jersey_size ?? '—')}</td>
              <td className="px-6 py-4 font-mono text-xs">{p.orderCode}</td>
              <td className="px-6 py-4">
                <Badge tone={PAY[p.orderStatus].tone}>{PAY[p.orderStatus].label}</Badge>
              </td>
              <td className="px-6 py-4 text-muted">{agoLabel(p.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
