import { Card, CardTitle } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/States'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { rupiah, tanggal } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

interface BalanceView {
  balance: number
  onHold: number
  available: number
  entries: { id: string; type: 'ticket_sale' | 'platform_fee' | 'refund' | 'payout' | 'adjustment'; amount: number; description: string | null; createdAt: string }[]
}

const TYPE: Record<BalanceView['entries'][number]['type'], string> = {
  ticket_sale: 'Penjualan tiket',
  platform_fee: 'Potongan Nolaid',
  refund: 'Pengembalian dana',
  payout: 'Pencairan',
  adjustment: 'Penyesuaian',
}

/** Saldo penyelenggara dari buku besar (pembayaran 1 pintu lewat merchant Nolaid). */
export default function Balance() {
  const ctx = useDashboard()
  const allowed = ctx.can('org.balance')
  const b = useApi(allowed ? orgPath(ctx, '/balance') : null, (signal) => api<BalanceView>(orgPath(ctx, '/balance'), { signal }))

  if (!allowed) return <p className="text-muted">Anda tidak punya akses ke saldo. Minta pemilik menambahkan hak "Saldo" di menu Tim & hak akses.</p>

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm text-muted">{ctx.org.name}</p>
      <h1 className="display mt-1 text-3xl">Pembayaran & saldo</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Semua pembayaran peserta masuk lewat satu pintu (merchant Nolaid). Saldo di bawah adalah hak penyelenggara setelah potongan platform, siap dicairkan ke rekening terdaftar.
      </p>
      {b.error && !b.data ? (
        <ErrorState className="mt-6" error={b.error} onRetry={b.reload} />
      ) : !b.data ? (
        <Skeleton className="mt-6 h-64" />
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['Saldo', b.data.balance],
              ['Sedang dicairkan', b.data.onHold],
              ['Bisa dicairkan', b.data.available],
            ].map(([l, v], i) => (
              <Card key={l} className={cn('p-5', i === 2 && 'bg-brand-600 text-white ring-0')}>
                <p className={cn('text-sm', i === 2 ? 'text-white/75' : 'text-muted')}>{l}</p>
                <p className="display mt-2 text-3xl">{rupiah(Number(v))}</p>
              </Card>
            ))}
          </div>
          <Card className="mt-6 overflow-hidden p-0">
            <CardTitle className="p-6 pb-4">Riwayat buku besar</CardTitle>
            {b.data.entries.length ? (
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-line border-t border-line">
                  {b.data.entries.map((e) => (
                    <tr key={e.id}>
                      <td className="px-6 py-3 text-muted">{tanggal(e.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                      <td className="px-6 py-3">
                        <p className="font-semibold">{TYPE[e.type]}</p>
                        {e.description && <p className="text-xs text-muted">{e.description}</p>}
                      </td>
                      <td className={cn('px-6 py-3 text-right font-bold tabular-nums', e.amount < 0 ? 'text-danger' : 'text-success')}>
                        {e.amount < 0 ? '−' : '+'}
                        {rupiah(Math.abs(e.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="px-6 pb-6 text-sm text-muted">Belum ada transaksi.</p>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
