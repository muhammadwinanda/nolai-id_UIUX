import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import {
  CalendarRange,
  ClipboardList,
  LayoutTemplate,
  Megaphone,
  ExternalLink,
  LogOut,
  FileLock2,
  LayoutDashboard,
  Menu,
  Palette,
  QrCode,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { OrganizerApply } from '@/components/dashboard/OrganizerApply'
import { Alert, ErrorState, Spinner } from '@/components/States'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/cn'
import { tanggal } from '@/lib/format'
import { signOut, useSession } from '@/lib/session'
import type { Me, OrganizerEvent } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { can, hasPlatformAccess, roleLabel } from '@/lib/access'
import type { AccessAction, Permissions } from '@/lib/types'
import type { DashboardContext } from './dashboard'

const ACTIVE_EVENT = 'nolai.activeEvent'

type MenuItem = { to: string; label: string; icon: typeof Users; end?: boolean; module?: string; action?: AccessAction }

/** Menu tampil bila punya hak `action` (bawaan: Lihat) pada `module` — lihat src/access/catalog.ts di services. */
const menu: MenuItem[] = [
  { to: '/app', label: 'Ringkasan', icon: LayoutDashboard, end: true, module: 'org.overview' },
  { to: '/app/event', label: 'Event saya', icon: CalendarRange, module: 'org.events' },
  { to: '/app/halaman', label: 'Halaman event', icon: LayoutTemplate, module: 'org.events.page' },
  { to: '/app/formulir', label: 'Formulir', icon: ClipboardList, module: 'org.events.form' },
  { to: '/app/iklan', label: 'Iklan & sponsor', icon: Megaphone, module: 'org.events.ads' },
  { to: '/app/peserta', label: 'Peserta', icon: Users, module: 'org.participants' },
  { to: '/app/check-in', label: 'Check-in race pack', icon: QrCode, module: 'org.checkin', action: 'C' },
  { to: '/app/saldo', label: 'Saldo & pencairan', icon: Wallet, module: 'org.balance' },
  { to: '/app/dokumen', label: 'Dokumen', icon: FileLock2, module: 'org.documents' },
  { to: '/app/tim', label: 'Tim & hak akses', icon: UserCog, module: 'org.team' },
  { to: '/app/pengaturan', label: 'Pengaturan', icon: Settings },
  // Halaman pengembang, tidak tampil di build produksi
  ...(import.meta.env.DEV ? [{ to: '/design-system', label: 'Design system', icon: Palette }] : []),
]

const visibleMenu = (p: Permissions | undefined) => menu.filter((m) => !m.module || can(p, m.module, m.action ?? 'R'))

function Sidebar({ onNavigate, ctx, isAdmin }: { onNavigate?: () => void; ctx?: DashboardContext; isAdmin?: boolean }) {
  return (
    <div className="flex h-full flex-col gap-8 bg-brand-900 px-4 py-6 text-white">
      <div className="px-2">
        <Logo inverted />
      </div>
      <nav className="flex flex-col gap-1">
        {visibleMenu(ctx?.permissions).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                isActive ? 'bg-brand-600 text-white shadow-lg shadow-brand-900/40' : 'text-white/70 hover:bg-white/5 hover:text-white',
              )
            }
          >
            <Icon className="size-4.5" strokeWidth={2.2} />
            {label}
          </NavLink>
        ))}
        {isAdmin && (
          <NavLink
            to="/admin"
            onClick={onNavigate}
            className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-medium text-white/70 transition hover:bg-white/5 hover:text-white"
          >
            <ShieldCheck className="size-4.5" strokeWidth={2.2} />
            Admin Nolaid
          </NavLink>
        )}
      </nav>
      {ctx && (
        <div className="mt-auto flex flex-col gap-2 rounded-2xl bg-white/5 p-4 text-sm">
          <p className="text-xs text-white/50">{ctx.org.name}</p>
          {ctx.events.length ? (
            <>
              <label htmlFor="active-event" className="text-xs text-white/50">
                Event aktif
              </label>
              <select
                id="active-event"
                value={ctx.event?.id ?? ''}
                onChange={(e) => ctx.setEventId(e.target.value)}
                className="w-full rounded-lg bg-white/10 px-2 py-1.5 font-bold text-white focus:outline-none [&>option]:text-ink"
              >
                {ctx.events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
              {ctx.event && (
                <p className="text-white/60">
                  {tanggal(ctx.event.startAt, { day: 'numeric', month: 'short' })}
                  {ctx.event.region && ` · ${ctx.event.region}`}
                </p>
              )}
            </>
          ) : (
            <p className="text-white/60">Belum ada event.</p>
          )}
        </div>
      )}
    </div>
  )
}

/** Dasbor penyelenggara: wajib masuk; memuat akun, penyelenggara, dan daftar event. */
export function AppLayout() {
  const session = useSession()
  const location = useLocation()
  if (!session) return <Navigate to={`/masuk?next=${encodeURIComponent(location.pathname)}`} replace />
  return <Dashboard />
}

function Dashboard() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const me = useApi('me', (signal) => api<Me>('/auth/me', { signal }))
  const [orgId, setOrgId] = useState<string>()
  const org = me.data?.organizers.find((o) => o.id === orgId) ?? me.data?.organizers[0]
  const access = useApi(org ? `org-access:${org.id}` : null, (signal) => api<{ role: string; permissions: Permissions; events: string[] | null }>(`/organizer/${org!.id}/access/me`, { signal }))
  const permissions = access.data?.permissions
  const canSeeEvents = can(permissions, 'org.events')
  const events = useApi(org && canSeeEvents ? `org-events:${org.id}` : null, (signal) => api<OrganizerEvent[]>(`/organizer/${org!.id}/events`, { signal }))
  const [eventId, setEventIdState] = useState(() => localStorage.getItem(ACTIVE_EVENT) ?? '')
  const setEventId = (id: string) => {
    setEventIdState(id)
    localStorage.setItem(ACTIVE_EVENT, id)
  }
  const list = events.data ?? []
  // Bawaan: event terbit terdekat yang belum lewat
  const upcoming = list.filter((e) => e.status === 'published' && new Date(e.startAt).getTime() > Date.now()).sort((a, b) => a.startAt.localeCompare(b.startAt))
  const event = list.find((e) => e.id === eventId) ?? upcoming[0] ?? list[0] ?? null

  // Token kedaluwarsa → keluar & masuk lagi
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) signOut()
  }, [me.error])

  const isAdmin = hasPlatformAccess(me.data)
  const ctx: DashboardContext | undefined =
    me.data && org && permissions
      ? { me: me.data, org, events: list, event, setEventId, reloadEvents: events.reload, permissions, can: (m, a = 'R') => can(permissions, m, a), eventScope: access.data?.events ?? null, reloadAccess: access.reload }
      : undefined
  // Halaman awal (/app = Ringkasan) tanpa hak Ringkasan → menu pertama yang boleh dibuka
  const firstAllowed = visibleMenu(permissions)[0]?.to
  const redirect = permissions && location.pathname === '/app' && !can(permissions, 'org.overview') && firstAllowed && firstAllowed !== '/app' ? firstAllowed : null
  const initials = (me.data?.fullName ?? '?')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-dvh lg:block">
        <Sidebar ctx={ctx} isAdmin={isAdmin} />
      </aside>

      {/* Sidebar mobile */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Tutup menu"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setOpen(false)}
          />
          <aside className="relative h-full w-72">
            <Sidebar ctx={ctx} isAdmin={isAdmin} onNavigate={() => setOpen(false)} />
            <button
              aria-label="Tutup menu"
              onClick={() => setOpen(false)}
              className="absolute top-6 right-4 rounded-lg p-1.5 text-white/70 hover:bg-white/10"
            >
              <X className="size-5" />
            </button>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line/70 bg-paper/80 px-5 backdrop-blur">
          <button
            aria-label="Buka menu"
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 hover:bg-ink/5 lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          {me.data && me.data.organizers.length > 1 && (
            <select
              aria-label="Penyelenggara"
              value={org?.id}
              onChange={(e) => setOrgId(e.target.value)}
              className="h-10 rounded-full bg-surface px-4 text-sm font-semibold ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
            >
              {me.data.organizers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          )}
          {ctx?.event && (
            <Link to={`/event/${ctx.event.slug}`} target="_blank" className="hidden items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline sm:flex">
              Halaman publik <ExternalLink className="size-3.5" />
            </Link>
          )}
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden text-right text-sm leading-tight sm:block">
              <p className="font-bold">{me.data?.fullName}</p>
              <p className="text-xs text-muted">{org ? `${roleLabel(org.role)} · ${org.name}` : me.data?.email}</p>
            </div>
            <div className="grid size-9 place-items-center rounded-full bg-accent-500 text-sm font-bold text-white">{initials}</div>
            <button aria-label="Keluar" title="Keluar" onClick={signOut} className="rounded-full p-2.5 text-muted hover:bg-ink/5 hover:text-ink">
              <LogOut className="size-5" />
            </button>
          </div>
        </header>
        <main className="flex-1 px-5 py-8 lg:px-10">
          {me.error && !me.data ? (
            <ErrorState error={me.error} onRetry={me.reload} />
          ) : !me.data || (org && ((!access.data && !access.error) || (canSeeEvents && !events.data && !events.error))) ? (
            <div className="grid place-items-center py-24 text-muted">
              <Spinner className="size-6" />
            </div>
          ) : !org ? (
            isAdmin ? <AdminNoOrganizer /> : <OrganizerApply me={me.data} onDone={me.reload} />
          ) : access.error && !access.data ? (
            <ErrorState error={access.error} onRetry={access.reload} />
          ) : events.error && !events.data ? (
            <ErrorState error={events.error} onRetry={events.reload} />
          ) : redirect ? (
            <Navigate to={redirect} replace />
          ) : (
            <>
              <OrganizerStatusBanner status={org.status} onRefresh={me.reload} />
              <Outlet context={ctx} />
            </>
          )}
        </main>
      </div>
    </div>
  )
}

/** Status verifikasi penyelenggara: menunggu → boleh menyiapkan draf; dibekukan → hanya baca. */
function OrganizerStatusBanner({ status, onRefresh }: { status: DashboardContext['org']['status']; onRefresh: () => void }) {
  if (status === 'active') return null
  return (
    <Alert
      tone={status === 'pending' ? 'warning' : 'danger'}
      className="mx-auto mb-6 max-w-6xl"
      title={status === 'pending' ? 'Menunggu verifikasi Nolaid' : 'Penyelenggara dibekukan'}
    >
      {status === 'pending' ? (
        <>
          Anda sudah bisa menyiapkan event, kategori, harga, dan formulir. Event baru bisa diterbitkan setelah tim Nolaid memverifikasi penyelenggara ini.{' '}
          <Link to="/app/dokumen" className="font-semibold underline">
            Unggah KTP pemilik
          </Link>{' '}
          agar verifikasi bisa diproses. ·{' '}
          <button onClick={onRefresh} className="font-semibold underline">
            Periksa status
          </button>
        </>
      ) : (
        <>
          Data tetap bisa dilihat, tetapi semua perubahan dikunci (kecuali unggah dokumen). Hubungi tim Nolaid di{' '}
          <a href="https://www.instagram.com/nolai.id" target="_blank" rel="noreferrer" className="font-semibold underline">
            @nolai.id
          </a>{' '}
          untuk informasi lebih lanjut.
        </>
      )}
    </Alert>
  )
}

function AdminNoOrganizer() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="display text-3xl">Akun admin Nolaid</h1>
      <p className="mt-3 text-muted">Akun ini tidak tergabung di penyelenggara mana pun. Tinjau dan verifikasi pendaftaran penyelenggara dari panel admin.</p>
      <Link to="/admin" className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white hover:bg-brand-700">
        <ShieldCheck className="size-4" /> Buka panel admin
      </Link>
    </div>
  )
}
