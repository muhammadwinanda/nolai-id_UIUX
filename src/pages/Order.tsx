import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { CheckCircle2, Clock, CreditCard, Search, XCircle } from 'lucide-react'
import { BibTicket } from '@/components/BibTicket'
import { Badge, Button, Card, CardTitle, Input } from '@/components/ui'
import { ErrorState, Skeleton } from '@/components/States'
import { api, ApiError } from '@/lib/api'
import { jam, rupiah, sisaWaktu, tanggal } from '@/lib/format'
import { savedOrders } from '@/lib/session'
import type { OrderStatus, OrderView } from '@/lib/types'
import { useApi } from '@/lib/useApi'

const STATUS: Record<OrderStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  pending: { label: 'Menunggu pembayaran', tone: 'warning' },
  paid: { label: 'Lunas', tone: 'success' },
  expired: { label: 'Kedaluwarsa', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
  failed: { label: 'Pembayaran gagal', tone: 'danger' },
  refunded: { label: 'Dana dikembalikan', tone: 'neutral' },
}

/** /pesanan/:code?email= — juga tujuan kembali dari halaman pembayaran gateway. */
export default function Order() {
  const { code = '' } = useParams()
  const [params] = useSearchParams()
  const email = params.get('email') ?? savedOrders().find((o) => o.code === code)?.email ?? ''
  const { data: order, error, reload } = useApi(email ? `order:${code}:${email}` : null, (signal) => api<OrderView>(`/orders/${code}`, { query: { email }, signal }))

  // Menunggu konfirmasi gateway: cek ulang tiap 5 detik
  useEffect(() => {
    if (order?.status !== 'pending') return
    const t = setInterval(reload, 5000)
    return () => clearInterval(t)
  }, [order?.status, reload])

  if (!email) return <OrderLookup initialCode={code} />

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      {error && !order ? (
        error instanceof ApiError && error.status === 404 ? (
          <OrderLookup initialCode={code} notFound />
        ) : (
          <ErrorState error={error} onRetry={reload} />
        )
      ) : !order ? (
        <Skeleton className="h-96" />
      ) : (
        <OrderDetail order={order} email={email} />
      )}
    </main>
  )
}

function OrderDetail({ order: o, email }: { order: OrderView; email: string }) {
  const s = STATUS[o.status]
  const [left, setLeft] = useState(() => (new Date(o.expiresAt).getTime() - Date.now()) / 1000)
  useEffect(() => {
    if (o.status !== 'pending') return
    const t = setInterval(() => setLeft((new Date(o.expiresAt).getTime() - Date.now()) / 1000), 1000)
    return () => clearInterval(t)
  }, [o.status, o.expiresAt])

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to={`/event/${o.event.slug}`} className="text-sm font-semibold text-brand-600 hover:underline">
          {o.event.name}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="display text-3xl sm:text-4xl">Pesanan {o.code}</h1>
          <Badge tone={s.tone} className="text-sm">
            {s.label}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted">
          {tanggal(o.event.startAt, { dateStyle: 'full' })} · start {jam(o.event.startAt)}
        </p>
      </div>

      {o.status === 'pending' && (
        <Card className="flex flex-col gap-4 bg-warning/5 ring-warning/25 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 size-5 shrink-0 text-warning" />
            <div>
              <p className="font-bold">Selesaikan pembayaran {rupiah(o.total)}</p>
              <p className="text-sm text-muted">
                {left > 0 ? `Sisa waktu ${sisaWaktu(left)}. Lewat dari itu slot dilepas untuk pendaftar lain.` : 'Batas waktu pembayaran sudah lewat.'} Halaman ini otomatis diperbarui setelah pembayaran diterima.
              </p>
            </div>
          </div>
          {o.paymentUrl && left > 0 && (
            <a href={o.paymentUrl}>
              <Button variant="accent" icon={<CreditCard className="size-4" />}>
                Bayar sekarang
              </Button>
            </a>
          )}
        </Card>
      )}
      {o.status === 'paid' && (
        <Card className="flex items-start gap-3 bg-success/5 ring-success/20">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
          <div>
            <p className="font-bold">Pembayaran diterima — sampai jumpa di garis start!</p>
            <p className="text-sm text-muted">E-tiket juga dikirim ke {email}. Tunjukkan QR saat pengambilan race pack.</p>
          </div>
        </Card>
      )}
      {(o.status === 'expired' || o.status === 'failed' || o.status === 'cancelled') && (
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 size-5 shrink-0 text-danger" />
            <p className="text-sm text-muted">Pesanan ini tidak lagi berlaku dan slotnya sudah dilepas. Silakan daftar ulang bila kuota masih tersedia.</p>
          </div>
          <Link to={`/event/${o.event.slug}`}>
            <Button variant="secondary">Daftar ulang</Button>
          </Link>
        </Card>
      )}

      {o.status === 'paid' && (
        <div className="grid gap-6 md:grid-cols-2">
          {o.participants
            .filter((p) => p.status === 'confirmed')
            .map((p) => (
              <Link key={p.ticketCode} to={`/tiket/${p.ticketCode}`} className="transition hover:-translate-y-0.5">
                <BibTicket
                  number={p.bibNumber ?? '—'}
                  name={p.name}
                  event={o.event.name}
                  category={p.category}
                  date={`${tanggal(o.event.startAt, { day: 'numeric', month: 'short', year: 'numeric' })} · ${jam(o.event.startAt)}`}
                  qrValue={p.ticketCode ?? undefined}
                />
              </Link>
            ))}
        </div>
      )}

      <Card>
        <CardTitle>Rincian</CardTitle>
        <div className="mt-4 divide-y divide-line text-sm">
          {o.participants.map((p, i) => (
            <div key={i} className="flex justify-between gap-4 py-2.5">
              <span>
                <b>{p.name}</b> <span className="text-muted">· {p.category}</span>
              </span>
              <span>{rupiah(p.unitPrice)}</span>
            </div>
          ))}
          {o.discountTotal > 0 && (
            <div className="flex justify-between py-2.5 text-success">
              <span>Diskon</span>
              <span>−{rupiah(o.discountTotal)}</span>
            </div>
          )}
          <div className="flex justify-between py-2.5">
            <span className="text-muted">Biaya layanan</span>
            <span>{rupiah(o.serviceFeeTotal)}</span>
          </div>
          <div className="flex justify-between pt-3 text-base font-extrabold">
            <span>Total</span>
            <span>{rupiah(o.total)}</span>
          </div>
        </div>
      </Card>
    </div>
  )
}

/** /pesanan — cari pesanan dengan kode + email, dan daftar pesanan dari perangkat ini. */
export function OrderLookup({ initialCode = '', notFound }: { initialCode?: string; notFound?: boolean }) {
  const navigate = useNavigate()
  const [code, setCode] = useState(initialCode)
  const [email, setEmail] = useState('')
  const mine = savedOrders()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (code.trim() && email.trim()) navigate(`/pesanan/${code.trim().toUpperCase()}?email=${encodeURIComponent(email.trim().toLowerCase())}`)
  }

  return (
    <main className="mx-auto grid max-w-4xl gap-8 px-5 py-12 md:grid-cols-2">
      <div>
        <h1 className="display text-4xl">Cek pesanan</h1>
        <p className="mt-2 text-muted">Masukkan kode pesanan (NLD-…) dan email pembeli untuk melihat status pembayaran dan e-tiket.</p>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <Input label="Kode pesanan" value={code} onChange={(e) => setCode(e.target.value)} placeholder="NLD-XXXXXXXX" required />
          <Input label="Email pembeli" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@contoh.id" required error={notFound ? 'Pesanan tidak ditemukan — periksa kode dan email.' : undefined} />
          <Button type="submit" icon={<Search className="size-4" />}>
            Cari pesanan
          </Button>
        </form>
      </div>
      <Card className="self-start">
        <CardTitle>Pesanan di perangkat ini</CardTitle>
        {mine.length ? (
          <ul className="mt-3 divide-y divide-line text-sm">
            {mine.map((o) => (
              <li key={o.code}>
                <Link to={`/pesanan/${o.code}?email=${encodeURIComponent(o.email)}`} className="flex justify-between gap-3 py-3 hover:text-brand-600">
                  <span>
                    <b className="font-mono">{o.code}</b>
                    <span className="block text-muted">{o.event}</span>
                  </span>
                  <span className="text-xs text-muted">{tanggal(o.at, { day: 'numeric', month: 'short' })}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Belum ada. Pesanan yang Anda buat di browser ini akan muncul di sini.</p>
        )}
      </Card>
    </main>
  )
}
