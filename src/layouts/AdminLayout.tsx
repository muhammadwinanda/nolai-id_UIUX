import { useEffect } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { ArrowLeft, LogOut, ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ErrorState, Spinner } from '@/components/States'
import { api, ApiError } from '@/lib/api'
import { signOut, useSession } from '@/lib/session'
import type { Me } from '@/lib/types'
import { cn } from '@/lib/cn'
import { useApi } from '@/lib/useApi'
import { can, hasPlatformAccess } from '@/lib/access'

/** Menu admin: tampil bila punya hak Lihat pada modulnya (super admin: semua). */
const NAV = [
  { to: '/admin', label: 'Penyelenggara', module: 'admin.organizers' },
  { to: '/admin/event', label: 'Event', module: 'admin.events' },
  { to: '/admin/iklan', label: 'Moderasi iklan', module: 'admin.ads' },
  { to: '/admin/hak-akses', label: 'Hak akses', module: 'admin.access' },
]

/**
 * Panel admin Nolaid: akun dengan hak dari grup platform (admin@nolai.id lewat grup Super Admin).
 * Pemeriksaan di sini hanya untuk tampilan — otorisasi sebenarnya dilakukan backend di setiap
 * endpoint /admin/* (hak dibaca ulang dari database).
 */
export function AdminLayout() {
  const session = useSession()
  const location = useLocation()
  if (!session) return <Navigate to={`/masuk?next=${encodeURIComponent(location.pathname)}`} replace />
  return <AdminShell />
}

function AdminShell() {
  const location = useLocation()
  const me = useApi('me', (signal) => api<Me>('/auth/me', { signal }))
  const nav = me.data ? NAV.filter((n) => can(me.data!.platform.permissions, n.module)) : []
  // /admin = Penyelenggara; tanpa hak itu → menu pertama yang boleh dibuka
  const redirect = location.pathname === '/admin' && nav.length && nav[0].to !== '/admin' ? nav[0].to : null
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) signOut()
  }, [me.error])

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 flex h-16 items-center gap-4 bg-brand-900 px-5 text-white">
        <Logo inverted />
        <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold sm:flex">
          <ShieldCheck className="size-3.5" /> Admin Nolaid
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Link to="/app" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white">
            <ArrowLeft className="size-4" /> Dasbor
          </Link>
          <span className="hidden text-sm font-semibold sm:block">{me.data?.fullName}</span>
          <button aria-label="Keluar" title="Keluar" onClick={signOut} className="rounded-full p-2.5 text-white/70 hover:bg-white/10 hover:text-white">
            <LogOut className="size-5" />
          </button>
        </div>
      </header>
      <main className="px-4 py-8 sm:px-5 lg:px-10">
        {me.error && !me.data ? (
          <ErrorState error={me.error} onRetry={me.reload} />
        ) : !me.data ? (
          <div className="grid place-items-center py-24 text-muted">
            <Spinner className="size-6" />
          </div>
        ) : !hasPlatformAccess(me.data) ? (
          <div className="mx-auto max-w-lg py-16 text-center">
            <h1 className="display text-3xl">Khusus admin Nolaid</h1>
            <p className="mt-3 text-muted">Akun ini tidak punya akses ke panel admin.</p>
            <Link to="/app" className="mt-6 inline-block font-semibold text-brand-600 hover:underline">
              Kembali ke dasbor
            </Link>
          </div>
        ) : (
          <>
            <nav className="mx-auto mb-6 flex max-w-6xl gap-1">
              {nav.map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={({ isActive }) => cn('rounded-full px-4 py-1.5 text-sm font-semibold transition', isActive ? 'bg-ink text-white' : 'text-muted hover:bg-ink/5 hover:text-ink')}
                >
                  {label}
                </NavLink>
              ))}
            </nav>
            {redirect ? <Navigate to={redirect} replace /> : <Outlet />}
          </>
        )}
      </main>
    </div>
  )
}
