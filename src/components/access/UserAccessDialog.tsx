import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { CalendarRange, FileText, Folder, FolderOpen, Menu, MinusSquare, PlusSquare, RefreshCw, Save, ShieldCheck, X } from 'lucide-react'
import { Alert, Spinner } from '@/components/States'
import { Button } from '@/components/ui'
import { ACTION_LABEL, can } from '@/lib/access'
import { friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { tanggal } from '@/lib/format'
import type { AccessAction, AccessGroup, AccessModule, Permissions } from '@/lib/types'

/** Data akses satu pengguna: baris grup_akses_modul + lingkup event (null = semua event). */
export interface UserAccessValue {
  grants: number[]
  events?: string[] | null
}

interface EventOption {
  id: string
  name: string
  startAt: string
}

/** Checkbox dengan keadaan "sebagian" (indeterminate), seperti pohon SIMGOS. */
function Check({ indeterminate, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { indeterminate?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate && !props.checked
  }, [indeterminate, props.checked])
  return <input ref={ref} type="checkbox" className={cn('size-4.5 shrink-0 accent-brand-600 disabled:cursor-not-allowed disabled:opacity-40', className)} {...props} />
}

const actionText = (a: string) =>
  a
    .split('')
    .map((x) => ACTION_LABEL[x as AccessAction])
    .join(' · ')

type Row = AccessGroup['modules'][number]
interface Node {
  row: Row
  children: Node[]
}

/** Baris modul grup → pohon (induk dari katalog modul). Anak tanpa induk di grup tampil di akar. */
function buildTree(rows: Row[], catalog: AccessModule[]): Node[] {
  const parentOf = new Map(catalog.map((m) => [m.code, m.parentCode]))
  const order = new Map(catalog.map((m, i) => [m.code, i]))
  const sorted = [...rows].sort((a, b) => (order.get(a.module) ?? 0) - (order.get(b.module) ?? 0))
  const nodes = new Map(sorted.map((r) => [r.module, { row: r, children: [] as Node[] }]))
  const roots: Node[] = []
  for (const n of nodes.values()) {
    const parent = parentOf.get(n.row.module)
    const p = parent ? nodes.get(parent) : undefined
    if (p) p.children.push(n)
    else roots.push(n)
  }
  return roots
}

const idsOf = (n: Node): number[] => [n.row.id, ...n.children.flatMap(idsOf)]

/**
 * Dialog "Atur akses" bergaya SIMGOS:
 * kiri = Nama Group · tengah = Modul Akses (pohon) grup yang dipilih · kanan = Event Akses.
 * Nilai yang disimpan: baris grup_akses_modul yang dicentang (pengguna_akses) + event (pengguna_akses_acara).
 */
export function UserAccessDialog({
  user,
  groups,
  modules,
  limit,
  events,
  eventLimit,
  load,
  onSave,
  onClose,
}: {
  user: { name: string; detail: string }
  groups: AccessGroup[]
  modules: AccessModule[]
  /** Hak pemberi (bukan pemilik/super admin); baris di luar haknya dikunci. */
  limit?: Permissions
  /** Daftar event untuk panel kanan. Tanpa ini panel kanan tidak tampil (mis. tim Nolaid). */
  events?: EventOption[]
  /** Event yang dipegang pemberi; null/undefined = semua. */
  eventLimit?: string[] | null
  load: () => Promise<UserAccessValue>
  onSave: (v: UserAccessValue) => Promise<void>
  onClose: () => void
}) {
  const [loaded, setLoaded] = useState<UserAccessValue>()
  const [loadError, setLoadError] = useState<unknown>()
  const [sel, setSel] = useState(new Set<number>())
  const [allEvents, setAllEvents] = useState(true)
  const [evSel, setEvSel] = useState(new Set<string>())
  const [activeGroup, setActiveGroup] = useState<string>()
  const [collapsed, setCollapsed] = useState(new Set<number>())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function refresh() {
    setLoadError(undefined)
    setError(undefined)
    try {
      const v = await load()
      setLoaded(v)
      setSel(new Set(v.grants))
      setAllEvents(v.events == null)
      setEvSel(new Set(v.events ?? []))
      setCollapsed(new Set())
      // Grup pertama yang dicentang (atau grup pertama) langsung terbuka di panel tengah
      setActiveGroup((cur) => cur ?? (groups.find((g) => g.modules.some((m) => v.grants.includes(m.id))) ?? groups[0])?.id)
    } catch (e) {
      setLoadError(e)
    }
  }
  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Esc menutup dialog
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const allowedRow = (r: Row) => !limit || r.actions.split('').every((a) => can(limit, r.module, a as AccessAction))
  const setMany = (ids: number[], on: boolean) =>
    setSel((s) => {
      const n = new Set(s)
      for (const id of ids) {
        const r = groups.flatMap((g) => g.modules).find((m) => m.id === id)
        if (r && !allowedRow(r)) continue
        if (on) n.add(id)
        else n.delete(id)
      }
      return n
    })
  const stateOf = (ids: number[]) => {
    const c = ids.filter((id) => sel.has(id)).length
    return { checked: ids.length > 0 && c === ids.length, partial: c > 0 && c < ids.length, any: c > 0 }
  }

  const group = groups.find((g) => g.id === activeGroup)
  const tree = group ? buildTree(group.modules, modules) : []
  const parentIds = tree.flatMap(function walk(n): number[] {
    return n.children.length ? [n.row.id, ...n.children.flatMap(walk)] : []
  })
  const expandedAll = parentIds.every((id) => !collapsed.has(id))

  const evAllowed = (id: string) => !eventLimit || eventLimit.includes(id)
  const allGroupIds = groups.flatMap((g) => g.modules.map((m) => m.id))
  const head = stateOf(allGroupIds)

  async function save() {
    if (events && !allEvents && evSel.size === 0) return setError('Pilih minimal satu event, atau centang "Semua event".')
    setBusy(true)
    setError(undefined)
    try {
      await onSave({ grants: [...sel], events: events ? (allEvents ? null : [...evSel]) : undefined })
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }

  function renderNode(n: Node, depth: number) {
    const ids = idsOf(n)
    const st = stateOf(ids)
    const hasKids = n.children.length > 0
    const open = !collapsed.has(n.row.id)
    const locked = !allowedRow(n.row)
    return (
      <li key={n.row.id}>
        <div className={cn('flex items-center gap-2 py-2 pr-4', st.any && 'bg-accent-50/70')} style={{ paddingLeft: 12 + depth * 28 }}>
          {hasKids ? (
            <button
              type="button"
              aria-label={open ? `Tutup ${n.row.name}` : `Buka ${n.row.name}`}
              onClick={() => setCollapsed((s) => (s.has(n.row.id) ? new Set([...s].filter((x) => x !== n.row.id)) : new Set([...s, n.row.id])))}
              className="text-brand-600"
            >
              {open ? <MinusSquare className="size-4.5" /> : <PlusSquare className="size-4.5" />}
            </button>
          ) : (
            <span className="w-4.5" />
          )}
          <Check checked={st.checked} indeterminate={st.partial} disabled={locked && !st.any} onChange={() => setMany(ids, !st.checked)} aria-label={n.row.name} />
          {hasKids ? open ? <FolderOpen className="size-4.5 text-brand-600" /> : <Folder className="size-4.5 text-brand-600" /> : <FileText className="size-4.5 text-muted" />}
          <span className={cn('flex-1 text-sm uppercase', hasKids && 'font-semibold')}>{n.row.name}</span>
          <span className="hidden text-[11px] text-muted sm:inline">{actionText(n.row.actions)}</span>
        </div>
        {hasKids && open && <ul>{n.children.map((c) => renderNode(c, depth + 1))}</ul>}
      </li>
    )
  }

  const panelHead = 'flex h-12 shrink-0 items-center gap-3 border-b border-line bg-paper px-3 text-sm font-semibold'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label={`Hak akses ${user.name}`}>
      <div className="flex h-[94dvh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl">
        {/* Kepala: Nama Pengguna / identitas */}
        <div className="flex min-h-14 items-center gap-3 bg-brand-600 px-4 text-white">
          <ShieldCheck className="size-5 shrink-0" />
          <p className="min-w-0 flex-1 truncate text-sm sm:text-base">
            Nama Pengguna : <b>{user.name}</b> <span className="text-white/70">/</span> {user.detail}
          </p>
          <button aria-label="Tutup" onClick={onClose} className="rounded-lg p-2 hover:bg-white/15">
            <X className="size-5" />
          </button>
        </div>

        {loadError ? (
          <div className="p-6">
            <Alert>{friendlyMessage(loadError)}</Alert>
          </div>
        ) : !loaded ? (
          <div className="grid flex-1 place-items-center text-muted">
            <Spinner className="size-6" />
          </div>
        ) : (
          <div className={cn('grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] divide-line max-lg:overflow-y-auto lg:divide-x', events ? 'lg:grid-cols-[1fr_1.35fr_1fr]' : 'lg:grid-cols-[1fr_1.6fr]')}>
            {/* ------------------------------ Kiri: Nama Group ------------------------------ */}
            <section className="flex min-h-0 flex-col max-lg:max-h-[45dvh]">
              <div className={panelHead}>
                <Check checked={head.checked} indeterminate={head.partial} onChange={() => setMany(allGroupIds, !head.checked)} aria-label="Pilih semua grup" />
                Nama Group
              </div>
              <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
                {groups.map((g) => {
                  const st = stateOf(g.modules.map((m) => m.id))
                  const active = g.id === activeGroup
                  return (
                    <li key={g.id} className={cn('flex items-center gap-3 px-3', st.any && 'bg-accent-50/70')}>
                      <Check checked={st.checked} indeterminate={st.partial} onChange={() => setMany(g.modules.map((m) => m.id), !st.checked)} aria-label={`Grup ${g.name}`} />
                      <button
                        type="button"
                        onClick={() => setActiveGroup(g.id)}
                        className={cn('my-1 flex-1 rounded-md px-2 py-2 text-left text-sm', active ? 'font-semibold ring-2 ring-brand-600' : 'hover:bg-ink/5')}
                      >
                        {g.name}
                        {g.builtin && <span className="ml-2 text-[11px] font-normal text-muted">bawaan</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* ------------------------------ Tengah: Modul Akses ------------------------------ */}
            <section className="flex min-h-0 flex-col max-lg:max-h-[60dvh] max-lg:border-t">
              <div className={panelHead}>
                <Menu className="size-4.5" />
                <span className="flex-1 truncate">Modul Akses{group ? ` - ${group.name}` : ''}</span>
                {parentIds.length > 0 && (
                  <label className="flex items-center gap-2 font-normal">
                    <Check checked={expandedAll} onChange={() => setCollapsed(expandedAll ? new Set(parentIds) : new Set())} />
                    Expand ?
                  </label>
                )}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {!group ? (
                  <p className="p-4 text-sm text-muted">Pilih grup di panel kiri.</p>
                ) : !tree.length ? (
                  <p className="p-4 text-sm text-muted">Grup ini belum punya modul.</p>
                ) : (
                  <ul className="py-1">{tree.map((n) => renderNode(n, 0))}</ul>
                )}
              </div>
            </section>

            {/* ------------------------------ Kanan: Event Akses ------------------------------ */}
            {events && (
              <section className="flex min-h-0 flex-col max-lg:max-h-[45dvh] max-lg:border-t">
                <div className={panelHead}>
                  <Check
                    checked={allEvents}
                    disabled={!!eventLimit}
                    title={eventLimit ? 'Anda hanya memegang sebagian event' : undefined}
                    onChange={() => {
                      // Dari "semua" ke pilihan: mulai dengan semua event tercentang, lalu hapus yang tidak perlu
                      if (allEvents) setEvSel(new Set(events.filter((e) => evAllowed(e.id)).map((e) => e.id)))
                      setAllEvents(!allEvents)
                    }}
                    aria-label="Semua event"
                  />
                  <span className="flex-1">Event Akses</span>
                  <span className="text-xs font-normal text-muted">{allEvents ? 'Semua event' : `${evSel.size} event`}</span>
                </div>
                <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
                  {!events.length && <li className="p-4 text-sm text-muted">Belum ada event.</li>}
                  {events.map((e) => {
                    const on = allEvents || evSel.has(e.id)
                    const ok = evAllowed(e.id)
                    return (
                      <li key={e.id} className={cn(on && 'bg-accent-50/70')}>
                        <label className={cn('flex items-center gap-3 px-3 py-2.5', allEvents || !ok ? 'cursor-default' : 'cursor-pointer')}>
                          <Check
                            checked={on}
                            disabled={allEvents || (!ok && !on)}
                            onChange={() =>
                              setEvSel((s) => {
                                const n = new Set(s)
                                if (n.has(e.id)) n.delete(e.id)
                                else n.add(e.id)
                                return n
                              })
                            }
                          />
                          <CalendarRange className="size-4 shrink-0 text-muted" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm">{e.name}</span>
                            <span className="text-[11px] text-muted">{tanggal(e.startAt, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
                {allEvents && <p className="border-t border-line px-3 py-2 text-xs text-muted">Termasuk event yang dibuat nanti. Hapus centang di atas untuk membatasi ke event tertentu.</p>}
              </section>
            )}
          </div>
        )}

        {/* Kaki: pesan + Simpan / Refresh */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-paper px-4 py-3">
          {error && <Alert className="mr-auto py-2">{error}</Alert>}
          <Button onClick={() => void save()} disabled={busy || !loaded} icon={busy ? <Spinner /> : <Save className="size-4" />}>
            Simpan
          </Button>
          <Button variant="danger" onClick={() => void refresh()} disabled={busy} icon={<RefreshCw className="size-4" />}>
            Refresh
          </Button>
        </div>
      </div>
    </div>
  )
}
