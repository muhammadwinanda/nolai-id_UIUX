import { Link } from 'react-router'
import { cn } from '@/lib/cn'

interface LogoProps {
  className?: string
  /** true untuk latar gelap: wordmark jadi putih */
  inverted?: boolean
}

/** Simbol N + tiket dari logo resmi, dengan wordmark teks agar tajam di semua ukuran. */
export function Logo({ className, inverted }: LogoProps) {
  return (
    <Link to="/" className={cn('inline-flex items-center gap-1.5', className)} aria-label="nolai.id beranda">
      <img src="/logo-mark.png" alt="" className="size-9 object-contain" />
      <span className={cn('display text-xl leading-none', inverted ? 'text-white' : 'text-ink')}>
        nolai<span className="text-accent-500">.id</span>
      </span>
    </Link>
  )
}

/** Logo lengkap (gambar resmi, termasuk tagline). Cocok untuk latar terang. */
export function LogoFull({ className }: { className?: string }) {
  return <img src="/logo-nolai.png" alt="nolai.id — Every Event Starts Here." className={className} />
}
