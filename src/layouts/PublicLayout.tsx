import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useEffect } from 'react'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui'
import { useSession } from '@/lib/session'

const nav = [
  { to: '/event', label: 'Event' },
  { to: '/pesanan', label: 'Cek pesanan' },
  { to: '/#fitur', label: 'Fitur' },
  { to: '/#cara-kerja', label: 'Cara kerja' },
]

const YEAR = new Date().getFullYear()

export function PublicLayout() {
  const { pathname, hash } = useLocation()
  const session = useSession()
  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' })
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className="rounded-lg px-3.5 py-2 text-sm font-semibold text-muted transition hover:bg-ink/5 hover:text-ink"
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {session ? (
              <span className="hidden text-sm font-semibold text-muted sm:block">{session.user.fullName.split(' ')[0]}</span>
            ) : (
              <Link to="/masuk" className="hidden sm:block">
                <Button variant="ghost" size="sm">Masuk</Button>
              </Link>
            )}
            <Link to="/app">
              <Button size="sm">Dasbor penyelenggara</Button>
            </Link>
          </div>
        </div>
      </header>
      <Outlet />
      <footer className="border-t border-line/70 bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-10 text-sm text-muted sm:flex-row sm:items-center">
          <div>
            <Logo />
            <p className="mt-2">Every Event Starts Here.</p>
          </div>
          <div className="flex flex-col gap-1 sm:items-end">
            <a href="https://www.instagram.com/nolai.id" target="_blank" rel="noreferrer" className="font-semibold text-ink hover:text-brand-600">
              @nolai.id
            </a>
            <p>© {YEAR} nolai.id. Semua hak dilindungi.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
