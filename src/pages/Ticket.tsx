import { Link, useParams } from 'react-router'
import { BibTicket } from '@/components/BibTicket'
import { ErrorState, Skeleton } from '@/components/States'
import { api, ApiError } from '@/lib/api'
import { jam, tanggal } from '@/lib/format'
import type { TicketView } from '@/lib/types'
import { useApi } from '@/lib/useApi'

/** /tiket/:ticketCode — e-tiket yang ditunjukkan saat pengambilan race pack (tujuan QR). */
export default function Ticket() {
  const { code = '' } = useParams()
  const { data: t, error, reload } = useApi(`ticket:${code}`, (signal) => api<TicketView>(`/tickets/${code}`, { signal }))

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-12">
      {error ? (
        error instanceof ApiError && error.status === 404 ? (
          <div className="text-center">
            <h1 className="display text-3xl">Tiket tidak ditemukan</h1>
            <p className="mt-2 text-muted">Kode tiket tidak valid atau pesanan belum lunas.</p>
          </div>
        ) : (
          <ErrorState error={error} onRetry={reload} />
        )
      ) : !t ? (
        <Skeleton className="h-[440px]" />
      ) : (
        <>
          <BibTicket
            number={t.bibNumber}
            name={t.name}
            event={t.event}
            category={t.category}
            date={`${tanggal(t.startAt, { day: 'numeric', month: 'short', year: 'numeric' })} · ${jam(t.startAt)}`}
            qrValue={code}
            status={t.racepackCollectedAt ? `Race pack diambil ${tanggal(t.racepackCollectedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Lunas · Siap ambil race pack'}
            statusTone={t.racepackCollectedAt ? 'muted' : 'success'}
          />
          <div className="text-center text-sm text-muted">
            {t.venue && <p>{t.venue}</p>}
            <p className="mt-1">
              Tunjukkan QR ini dan kartu identitas saat pengambilan race pack.{' '}
              <Link to={`/event/${t.eventSlug}`} className="font-semibold text-brand-600 hover:underline">
                Info event
              </Link>
            </p>
          </div>
        </>
      )}
    </main>
  )
}
