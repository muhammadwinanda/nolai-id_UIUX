import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui'
import { ApiError, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)} aria-hidden />
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-line/70', className)} />
}

/** Pesan galat dengan tombol "Coba lagi". */
export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const offline = error instanceof ApiError && error.code === 'NETWORK'
  return (
    <div className={cn('flex flex-col items-center gap-3 rounded-2xl bg-surface px-6 py-12 text-center ring-1 ring-line/70', className)}>
      <span className="grid size-12 place-items-center rounded-full bg-danger/10 text-danger">
        <AlertTriangle className="size-6" />
      </span>
      <p className="font-bold">{offline ? 'Server tidak dapat dihubungi' : 'Gagal memuat data'}</p>
      <p className="max-w-md text-sm text-muted">{friendlyMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} icon={<RefreshCw className="size-4" />}>
          Coba lagi
        </Button>
      )}
    </div>
  )
}

/** Kotak pesan di dalam formulir. */
export function Alert({ tone = 'danger', title, children, className }: { tone?: 'danger' | 'warning' | 'success' | 'info'; title?: string; children?: React.ReactNode; className?: string }) {
  const tones = {
    danger: 'bg-danger/8 text-danger ring-danger/20',
    warning: 'bg-warning/10 text-warning ring-warning/25',
    success: 'bg-success/10 text-success ring-success/20',
    info: 'bg-brand-50 text-brand-700 ring-brand-100',
  }
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('rounded-xl px-4 py-3 text-sm ring-1', tones[tone], className)}>
      {title && <p className="font-bold">{title}</p>}
      {children && <div className={cn(title && 'mt-0.5', 'text-ink/80')}>{children}</div>}
    </div>
  )
}
