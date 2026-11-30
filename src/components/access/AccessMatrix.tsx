import { useState } from 'react'
import { Badge } from '@/components/ui'
import { ACTION_LABEL, ACTIONS } from '@/lib/access'
import { cn } from '@/lib/cn'
import type { AccessAction, AccessModule, Permissions } from '@/lib/types'

/** Satu baris matriks = satu email. */
export interface MatrixRow {
  id: string
  fullName: string
  email: string
  /** Pemilik / super admin: akses penuh otomatis, tidak lewat grup. */
  full: boolean
  fullLabel: string
  permissions: Permissions | null
  groups: { id: string; name: string; partial: boolean }[]
  /** Event akses (khusus penyelenggara). undefined = kolom tidak ditampilkan. */
  events?: string
  self?: boolean
}

/**
 * Matriks "siapa bisa apa": baris = email, kolom = modul, isi = C/R/U/D.
 * Huruf biru = diizinkan, huruf pudar = modul punya aksi itu tetapi email ini tidak, titik = modul tidak punya aksi itu.
 * Hanya tampilan: backend tetap memeriksa setiap permintaan.
 */
export function AccessMatrix({ rows, modules, showEvents = false }: { rows: MatrixRow[]; modules: AccessModule[]; showEvents?: boolean }) {
  const [hover, setHover] = useState<string | null>(null)
  const cols = [...modules].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 min-w-56 border-b border-line bg-surface px-4 py-2 text-left align-bottom font-semibold">Email / grup</th>
              {showEvents && <th className="min-w-28 border-b border-line px-2 py-2 text-left align-bottom font-semibold">Event akses</th>}
              {cols.map((m) => (
                <th
                  key={m.code}
                  title={`${m.name}${m.description ? ` — ${m.description}` : ''}\n${m.code}`}
                  onMouseEnter={() => setHover(m.code)}
                  onMouseLeave={() => setHover(null)}
                  className={cn('min-w-20 border-b border-line px-1.5 py-2 text-center align-bottom font-semibold leading-tight', hover === m.code && 'bg-brand-50')}
                >
                  {m.parentCode && <span className="block text-[10px] font-normal text-muted">↳</span>}
                  {m.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="group">
                <td className="sticky left-0 z-10 border-b border-line bg-surface px-4 py-2.5 align-top group-hover:bg-paper">
                  <p className="truncate font-semibold text-ink">
                    {r.email}
                    {r.self && <span className="ml-1 font-normal text-muted">(Anda)</span>}
                  </p>
                  <p className="truncate text-[11px] text-muted">{r.fullName}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {r.full ? (
                      <Badge tone="brand">{r.fullLabel}</Badge>
                    ) : r.groups.length ? (
                      r.groups.map((g) => (
                        <Badge key={g.id} tone="neutral" title={g.partial ? 'Hanya sebagian baris grup ini yang diberikan' : undefined}>
                          {g.name}
                          {g.partial && ' (sebagian)'}
                        </Badge>
                      ))
                    ) : (
                      <Badge tone="warning">Tanpa grup = tanpa akses</Badge>
                    )}
                  </div>
                </td>
                {showEvents && <td className="border-b border-line px-2 py-2.5 align-top text-[11px] text-muted group-hover:bg-paper">{r.full ? 'Semua event' : (r.events ?? 'Semua event')}</td>}
                {cols.map((m) => {
                  const held = r.full ? m.actions : (r.permissions?.[m.code] ?? '')
                  return (
                    <td key={m.code} className={cn('border-b border-line px-1.5 py-2.5 text-center align-top group-hover:bg-paper', hover === m.code && 'bg-brand-50/60')}>
                      <Cell moduleActions={m.actions} held={held} />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Legend />
    </div>
  )
}

function Cell({ moduleActions, held }: { moduleActions: string; held: string }) {
  return (
    <span className="inline-flex gap-0.5 font-mono text-[11px]" aria-label={held ? held.split('').map((a) => ACTION_LABEL[a as AccessAction]).join(', ') : 'Tidak ada akses'}>
      {ACTIONS.map((a) => {
        const has = moduleActions.includes(a)
        const ok = has && held.includes(a)
        return (
          <span
            key={a}
            title={has ? `${ACTION_LABEL[a]}: ${ok ? 'boleh' : 'tidak'}` : `Modul ini tidak punya aksi ${ACTION_LABEL[a]}`}
            className={cn('grid size-4 place-items-center rounded', ok ? 'bg-brand-600 font-bold text-white' : has ? 'bg-ink/5 text-muted/50' : 'text-line')}
          >
            {has ? a : '·'}
          </span>
        )
      })}
    </span>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-3 text-[11px] text-muted">
      <span className="flex items-center gap-1">
        <span className="grid size-4 place-items-center rounded bg-brand-600 font-mono font-bold text-white">R</span> boleh
      </span>
      <span className="flex items-center gap-1">
        <span className="grid size-4 place-items-center rounded bg-ink/5 font-mono text-muted/50">R</span> tidak boleh
      </span>
      <span className="flex items-center gap-1">
        <span className="font-mono text-line">·</span> aksi tidak ada di modul
      </span>
      <span>C = Tambah · R = Lihat · U = Ubah · D = Hapus</span>
    </div>
  )
}
