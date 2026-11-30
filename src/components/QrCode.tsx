import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { cn } from '@/lib/cn'

/** Kode QR (SVG) — dipindai petugas saat pengambilan race pack. */
export function QrCode({ value, className }: { value: string; className?: string }) {
  const [svg, setSvg] = useState<string>()
  useEffect(() => {
    let alive = true
    QRCode.toString(value, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0f1d4c', light: '#ffffff' } })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(undefined))
    return () => {
      alive = false
    }
  }, [value])
  return (
    <div
      role="img"
      aria-label={`Kode QR ${value}`}
      className={cn('size-24 shrink-0 rounded-lg bg-white p-1.5 ring-1 ring-line [&>svg]:size-full', className)}
      // SVG dibuat lokal oleh pustaka qrcode dari teks kode tiket, bukan dari masukan HTML pengguna
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  )
}
