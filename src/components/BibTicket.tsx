import { cn } from '@/lib/cn'
import { QrCode } from './QrCode'

interface BibTicketProps {
  number: string
  name: string
  event: string
  category: string
  date: string
  /** Isi kode QR (kode tiket). Kosong = pola hiasan. */
  qrValue?: string
  status?: string
  statusTone?: 'success' | 'warning' | 'muted'
  className?: string
}

/** Visual nomor dada (BIB) sekaligus e-ticket — motif tiket dari logo. */
export function BibTicket({ number, name, event, category, date, qrValue, status = 'Lunas · Siap ambil race pack', statusTone = 'success', className }: BibTicketProps) {
  // pola kotak sederhana sebagai pengganti QR (dekoratif)
  const cells = Array.from({ length: 49 }, (_, i) => ((i * 37) % 11) % 3 !== 0)
  return (
    <div className={cn('relative overflow-hidden rounded-3xl bg-surface shadow-soft ring-1 ring-line', className)}>
      <div className="flex items-center justify-between bg-brand-600 px-6 py-3 text-white">
        <span className="display text-lg">nolai<span className="text-accent-400">.id</span></span>
        <span className="text-xs font-bold tracking-widest uppercase">E-Ticket · BIB</span>
      </div>
      <div className="px-6 pt-5 pb-6">
        <p className="text-xs font-semibold tracking-wider text-muted uppercase">{event}</p>
        <p className="display mt-1 text-7xl leading-none text-ink tabular-nums sm:text-8xl">{number}</p>
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-md bg-accent-500 px-2 py-0.5 text-sm font-extrabold text-white">{category}</span>
          <span className="font-bold">{name}</span>
        </div>
      </div>
      {/* sobekan tiket */}
      <div className="relative border-t-2 border-dashed border-line">
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-paper" />
        <span className="absolute -top-3 -right-3 size-6 rounded-full bg-paper" />
      </div>
      <div className="flex items-center justify-between gap-4 px-6 py-5">
        <div className="text-sm">
          <p className="text-muted">Tanggal</p>
          <p className="font-bold">{date}</p>
          <p className="mt-2 text-muted">Status</p>
          <p className={cn('font-bold', statusTone === 'success' ? 'text-success' : statusTone === 'warning' ? 'text-warning' : 'text-muted')}>{status}</p>
        </div>
        {qrValue ? (
          <QrCode value={qrValue} />
        ) : (
          <div className="grid size-20 shrink-0 grid-cols-7 gap-px rounded-lg bg-surface p-1 ring-1 ring-line" aria-hidden>
            {cells.map((on, i) => (
              <span key={i} className={on ? 'bg-ink' : 'bg-transparent'} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
