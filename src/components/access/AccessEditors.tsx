import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { Alert, Spinner } from '@/components/States'
import { Badge, Button, Input } from '@/components/ui'
import { ACTION_LABEL, ACTIONS, can, type GroupDraft } from '@/lib/access'
import { friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { AccessAction, AccessModule, Permissions } from '@/lib/types'

const actionText = (a: string) =>
  a
    .split('')
    .map((x) => ACTION_LABEL[x as AccessAction])
    .join(', ')

/** Ringkasan hak efektif: "Peserta: Lihat · Check-in: Tambah". */
export function PermissionSummary({ permissions, modules, empty = 'Belum ada akses' }: { permissions: Permissions | null; modules?: AccessModule[]; empty?: string }) {
  if (permissions === null) return <Badge tone="brand">Akses penuh</Badge>
  const entries = Object.entries(permissions)
  if (!entries.length) return <span className="text-xs text-muted">{empty}</span>
  const name = (code: string) => modules?.find((m) => m.code === code)?.name ?? code
  return (
    <div className="flex flex-wrap gap-1">
      {entries.map(([code, a]) => (
        <span key={code} className="rounded-md bg-ink/5 px-1.5 py-0.5 text-[11px]">
          <b className="font-semibold">{name(code)}</b> · {actionText(a)}
        </span>
      ))}
    </div>
  )
}

/* ------------------------------ Grup: modul × C/R/U/D ------------------------------ */

/**
 * Editor grup (templat), seperti aplikasi.group_pengguna_akses_module di SIMGOS:
 * setiap modul punya kolom Tambah/Lihat/Ubah/Hapus; hanya aksi yang dimiliki modul yang bisa dicentang.
 * `limit` = hak pemberi (bukan pemilik) — aksi di luar haknya dikunci, sama seperti aturan backend.
 */
export function GroupEditor({
  modules,
  initial,
  limit,
  onSubmit,
  onCancel,
  submitLabel = 'Simpan grup',
  extra,
}: {
  modules: AccessModule[]
  initial?: GroupDraft
  limit?: Permissions
  onSubmit: (d: GroupDraft) => Promise<void>
  onCancel: () => void
  submitLabel?: string
  extra?: React.ReactNode
}) {
  const [d, setD] = useState<GroupDraft>(initial ?? { name: '', description: '', modules: {} })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const toggle = (code: string, a: AccessAction) =>
    setD((s) => {
      const cur = s.modules[code] ?? ''
      const next = ACTIONS.filter((x) => (x === a ? !cur.includes(x) : cur.includes(x))).join('')
      const mods = { ...s.modules }
      if (next) mods[code] = next
      else delete mods[code]
      return { ...s, modules: mods }
    })

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (d.name.trim().length < 2) return setError('Nama grup minimal 2 karakter.')
    if (!Object.keys(d.modules).length) return setError('Centang minimal satu hak akses.')
    setBusy(true)
    setError(undefined)
    try {
      await onSubmit(d)
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nama grup" value={d.name} maxLength={80} onChange={(e) => setD((s) => ({ ...s, name: e.target.value }))} placeholder="mis. Petugas registrasi" />
        <Input label="Keterangan (opsional)" value={d.description} maxLength={200} onChange={(e) => setD((s) => ({ ...s, description: e.target.value }))} />
      </div>
      {extra}
      <div className="overflow-x-auto rounded-xl ring-1 ring-line">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-paper text-xs text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Modul</th>
              {ACTIONS.map((a) => (
                <th key={a} className="w-20 px-2 py-2.5 text-center font-semibold">
                  {ACTION_LABEL[a]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {modules.map((m) => (
              <tr key={m.code} className={cn(m.parentCode && 'bg-paper/40')}>
                <td className={cn('px-4 py-2', m.parentCode && 'pl-9')}>
                  <p className={cn(m.parentCode ? 'text-sm' : 'font-semibold')}>{m.name}</p>
                  {m.description && <p className="text-xs text-muted">{m.description}</p>}
                </td>
                {ACTIONS.map((a) => {
                  const has = m.actions.includes(a)
                  const locked = !!limit && !can(limit, m.code, a)
                  const on = (d.modules[m.code] ?? '').includes(a)
                  return (
                    <td key={a} className="px-2 py-2 text-center">
                      {has ? (
                        <label title={locked ? 'Anda tidak memiliki hak ini' : `${ACTION_LABEL[a]} ${m.name}`} className={cn('inline-flex', locked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer')}>
                          <input type="checkbox" className="size-4 accent-brand-600" checked={on} disabled={locked && !on} onChange={() => toggle(m.code, a)} />
                        </label>
                      ) : (
                        <span className="text-line">—</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy} icon={busy ? <Spinner /> : <Check className="size-4" />}>
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Batal
        </Button>
      </div>
    </form>
  )
}
