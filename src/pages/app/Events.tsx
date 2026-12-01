import { Link, useNavigate } from 'react-router'
import { ClipboardList, ExternalLink, LayoutTemplate, Megaphone, Plus, Settings2 } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { tanggal } from '@/lib/format'
import type { OrganizerEvent } from '@/lib/types'
import { useDashboard } from '@/layouts/dashboard'

const STATUS: Record<OrganizerEvent['status'], { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'brand' }> = {
  draft: { label: 'Draf', tone: 'neutral' },
  published: { label: 'Terbit', tone: 'success' },
  closed: { label: 'Ditutup', tone: 'warning' },
  finished: { label: 'Selesai', tone: 'brand' },
  cancelled: { label: 'Batal', tone: 'danger' },
}

/** Pintasan per event, tampil sesuai hak akses email yang sedang masuk. */
const SHORTCUTS = [
  { to: '/app/halaman', label: 'Halaman event', icon: LayoutTemplate, module: 'org.events.page' },
  { to: '/app/formulir', label: 'Formulir', icon: ClipboardList, module: 'org.events.form' },
  { to: '/app/iklan', label: 'Iklan & sponsor', icon: Megaphone, module: 'org.events.ads' },
] as const

export default function Events() {
  const ctx = useDashboard()
  const navigate = useNavigate()
  const shortcuts = SHORTCUTS.filter((s) => ctx.can(s.module))
  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-sm text-muted">{ctx.org.name}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="display text-3xl">Event saya</h1>
        {ctx.can('org.events', 'C') && ctx.org.status !== 'suspended' && (
          <Link to="/app/event/baru" className="ml-auto">
            <Button icon={<Plus className="size-4" />}>Buat event</Button>
          </Link>
        )}
      </div>
      <Card className="mt-6 overflow-hidden p-0">
        {ctx.events.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="border-b border-line bg-paper text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Event</th>
                  <th className="px-6 py-3 font-semibold">Tanggal</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Peserta lunas</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ctx.events.map((e) => {
                  const pct = e.quota ? Math.round((e.registered / e.quota) * 100) : 0
                  return (
                    <tr key={e.id} className={e.id === ctx.event?.id ? 'bg-brand-50/50' : 'hover:bg-paper/60'}>
                      <td className="px-6 py-4">
                        <Link to={`/app/event/${e.id}`} onClick={() => ctx.setEventId(e.id)} className="font-semibold hover:text-brand-600 hover:underline">
                          {e.name}
                        </Link>
                        <p className="text-xs text-muted">{e.region ?? '—'}</p>
                      </td>
                      <td className="px-6 py-4">{tanggal(e.startAt, { dateStyle: 'medium' })}</td>
                      <td className="px-6 py-4">
                        <Badge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Badge>
                        {e.holdAt && e.status !== 'cancelled' && (
                          <Badge tone="danger" className="ml-1.5" title={e.publicNotice ?? undefined}>
                            Ditangguhkan Nolaid
                          </Badge>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-line">
                            <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                          </div>
                          <span>
                            {e.registered.toLocaleString('id-ID')} / {e.quota.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Link to={`/app/event/${e.id}`} onClick={() => ctx.setEventId(e.id)} title="Kelola event" aria-label={`Kelola — ${e.name}`} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink">
                            <Settings2 className="size-4" />
                          </Link>
                          {shortcuts.map(({ to, label, icon: Icon }) => (
                            <button
                              key={to}
                              type="button"
                              title={label}
                              aria-label={`${label} — ${e.name}`}
                              onClick={() => {
                                ctx.setEventId(e.id)
                                navigate(to)
                              }}
                              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink"
                            >
                              <Icon className="size-4" />
                            </button>
                          ))}
                          {e.status !== 'draft' && (
                            <Link to={`/event/${e.slug}`} target="_blank" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink" aria-label="Halaman publik">
                              <ExternalLink className="size-4" />
                            </Link>
                          )}
                          <Link to="/app" onClick={() => ctx.setEventId(e.id)}>
                            <Button size="sm" variant={e.id === ctx.event?.id ? 'primary' : 'secondary'}>
                              {e.id === ctx.event?.id ? 'Aktif' : 'Pilih'}
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-muted">Belum ada event.</p>
            {ctx.can('org.events', 'C') && ctx.org.status !== 'suspended' && (
              <Link to="/app/event/baru">
                <Button icon={<Plus className="size-4" />}>Buat event pertama</Button>
              </Link>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
