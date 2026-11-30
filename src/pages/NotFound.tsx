import { Link } from 'react-router'
import { Button } from '@/components/ui'

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <p className="font-mono text-sm text-muted">404</p>
        <h1 className="display mt-2 text-4xl">Halaman tidak ditemukan</h1>
        <Link to="/" className="mt-8 inline-block">
          <Button>Kembali ke beranda</Button>
        </Link>
      </div>
    </div>
  )
}
