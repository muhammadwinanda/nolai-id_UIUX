import { useState, type FormEvent } from 'react'
import { KeyRound, Pencil, Plus, Trash2, UserMinus, UserPlus } from 'lucide-react'
import { GroupEditor, PermissionSummary } from '@/components/access/AccessEditors'
import { AccessMatrix } from '@/components/access/AccessMatrix'
import { UserAccessDialog } from '@/components/access/UserAccessDialog'
import { Alert, ErrorState, Skeleton, Spinner } from '@/components/States'
import { Badge, Button, Card, CardDescription, CardTitle, Input } from '@/components/ui'
import { draftOf, groupBody, roleLabel } from '@/lib/access'
import { api, friendlyMessage } from '@/lib/api'
import type { AccessGrant, AccessGroup, AccessModule, Permissions, TeamMember } from '@/lib/types'
import { useApi } from '@/lib/useApi'
import { orgPath, useDashboard } from '@/layouts/dashboard'

/**
 * Tim & hak akses penyelenggara (gaya SIMGOS):
 * modul → grup (templat hak per modul: Tambah/Lihat/Ubah/Hapus) → baris grup diberikan ke tiap anggota.
 */
export default function Team() {
  const ctx = useDashboard()
  const allowed = ctx.can('org.team')
  const members = useApi(allowed ? orgPath(ctx, '/members') : null, (signal) => api<TeamMember[]>(orgPath(ctx, '/members'), { signal }))
  const groups = useApi(allowed ? orgPath(ctx, '/access/groups') : null, (signal) => api<AccessGroup[]>(orgPath(ctx, '/access/groups'), { signal }))
  const modules = useApi(allowed ? orgPath(ctx, '/access/modules') : null, (signal) => api<AccessModule[]>(orgPath(ctx, '/access/modules'), { signal }))
  const [editing, setEditing] = useState<string | null>(null)

  if (!allowed) return <p className="text-muted">Anda tidak punya akses ke pengaturan tim. Minta pemilik penyelenggara menambahkan hak "Tim & hak akses".</p>

  const isOwner = ctx.org.role === 'owner'
  // Bukan pemilik: hanya bisa memberi hak yang dimiliki sendiri (backend menolak selebihnya)
  const limit: Permissions | undefined = isOwner ? undefined : ctx.permissions
  const reloadAll = () => {
    members.reload()
    groups.reload()
    ctx.reloadAccess()
  }

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm text-muted">{ctx.org.name}</p>
      <h1 className="display mt-1 text-3xl">Tim & hak akses</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Buat <b>grup</b> berisi hak per modul (Tambah, Lihat, Ubah, Hapus), lalu berikan baris-baris grup tersebut ke anggota tim. Pemilik selalu punya akses penuh. Rekening dan pencairan dana tetap khusus pemilik.
      </p>

      {/* ------------------------------ Anggota ------------------------------ */}
      <Card className="mt-6 overflow-hidden p-0">
        <div className="flex flex-wrap items-start justify-between gap-3 p-6 pb-4">
          <div>
            <CardTitle>Anggota tim</CardTitle>
            <CardDescription>Akun harus sudah terdaftar di Nolaid.</CardDescription>
          </div>
        </div>
        {ctx.can('org.team', 'C') && <AddMember onAdded={members.reload} />}
        {members.error && !members.data ? (
          <ErrorState className="m-6" error={members.error} onRetry={members.reload} />
        ) : !members.data || !groups.data ? (
          <Skeleton className="m-6 h-40" />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {members.data.map((m) => (
              <MemberRow
                key={m.userId}
                m={m}
                groups={groups.data!}
                modules={modules.data}
                limit={limit}
                isSelf={m.userId === ctx.me.id}
                editing={editing === m.userId}
                onEdit={(on) => setEditing(on ? m.userId : null)}
                onChanged={reloadAll}
              />
            ))}
          </ul>
        )}
      </Card>

      {/* ------------------------------ Matriks: siapa bisa apa ------------------------------ */}
      {members.data && modules.data && (
        <Card className="mt-6 overflow-hidden p-0">
          <div className="p-6 pb-4">
            <CardTitle>Siapa bisa apa</CardTitle>
            <CardDescription>
              Hak efektif setiap email di {ctx.org.name}: gabungan semua grup yang dipegangnya. Pemilik selalu penuh. Anggota tanpa grup tidak bisa membuka apa pun walaupun sudah tercatat di tim.
            </CardDescription>
          </div>
          <AccessMatrix
            showEvents
            modules={modules.data}
            rows={members.data.map((m) => ({
              id: m.userId,
              fullName: m.fullName,
              email: m.email,
              full: m.role === 'owner',
              fullLabel: 'Pemilik — akses penuh',
              permissions: m.permissions,
              groups: m.groups ?? [],
              events: m.events == null ? 'Semua event' : ctx.events.filter((e) => m.events!.includes(e.id)).map((e) => e.name).join(', ') || `${m.events.length} event`,
              self: m.userId === ctx.me.id,
            }))}
          />
        </Card>
      )}

      {/* ------------------------------ Grup ------------------------------ */}
      <Groups groups={groups.data} modules={modules.data} limit={limit} onChanged={reloadAll} error={groups.error ?? modules.error} onRetry={reloadAll} />
    </div>
  )
}

function AddMember({ onAdded }: { onAdded: () => void }) {
  const ctx = useDashboard()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !email) return
    setBusy(true)
    setError(undefined)
    try {
      await api(orgPath(ctx, '/members'), { method: 'POST', body: { email } })
      setEmail('')
      onAdded()
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3 px-6 pb-5">
      <div className="min-w-60 flex-1">
        <Input label="Tambah anggota (email akun)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@contoh.id" />
      </div>
      <Button type="submit" disabled={busy || !email} icon={busy ? <Spinner /> : <UserPlus className="size-4" />}>
        Tambah
      </Button>
      {error && <Alert className="w-full">{error}</Alert>}
    </form>
  )
}

function MemberRow({
  m,
  groups,
  modules,
  limit,
  isSelf,
  editing,
  onEdit,
  onChanged,
}: {
  m: TeamMember
  groups: AccessGroup[]
  modules?: AccessModule[]
  limit?: Permissions
  isSelf: boolean
  editing: boolean
  onEdit: (on: boolean) => void
  onChanged: () => void
}) {
  const ctx = useDashboard()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const owner = m.role === 'owner'
  // Pemilik bisa mengatur siapa pun selain pemilik; anggota tidak bisa mengubah aksesnya sendiri
  const canEdit = !owner && ctx.can('org.team', 'U') && (!isSelf || ctx.org.role === 'owner')

  async function remove() {
    if (!confirm(`Keluarkan ${m.fullName} dari tim? Semua hak aksesnya di penyelenggara ini akan dicabut.`)) return
    setBusy(true)
    setError(undefined)
    try {
      await api(orgPath(ctx, `/members/${m.userId}`), { method: 'DELETE' })
      onChanged()
    } catch (err) {
      setError(friendlyMessage(err))
      setBusy(false)
    }
  }

  return (
    <li className="px-6 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">
            {m.fullName}
            <Badge tone={owner ? 'brand' : 'neutral'}>{roleLabel(m.role)}</Badge>
            {isSelf && <span className="text-xs font-normal text-muted">(Anda)</span>}
          </p>
          <p className="truncate text-xs text-muted">{m.email}</p>
          <div className="mt-2">
            <PermissionSummary permissions={m.permissions} modules={modules} />
          </div>
          {!owner && (
            <p className="mt-1 text-[11px] text-muted">
              Event: {m.events == null ? 'semua event' : ctx.events.filter((e) => m.events!.includes(e.id)).map((e) => e.name).join(', ') || `${m.events.length} event`}
            </p>
          )}
        </div>
        <div className="flex gap-1">
          {canEdit && !editing && (
            <Button size="sm" variant="secondary" icon={<KeyRound className="size-4" />} onClick={() => onEdit(true)}>
              Atur akses
            </Button>
          )}
          {!owner && ctx.can('org.team', 'D') && (
            <button aria-label={`Keluarkan ${m.fullName}`} title="Keluarkan dari tim" onClick={() => void remove()} disabled={busy} className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-50">
              {busy ? <Spinner /> : <UserMinus className="size-4" />}
            </button>
          )}
        </div>
      </div>
      {error && <Alert className="mt-3">{error}</Alert>}
      {editing && modules && (
        <UserAccessDialog
          user={{ name: m.fullName, detail: `Email : ${m.email}` }}
          groups={groups}
          modules={modules}
          limit={limit}
          events={ctx.events}
          eventLimit={ctx.org.role === 'owner' ? null : ctx.eventScope}
          load={async () => {
            const d = await api<{ grants: AccessGrant[]; events: string[] | null }>(orgPath(ctx, `/access/members/${m.userId}`))
            return { grants: d.grants.filter((g) => g.active).map((g) => g.grantId), events: d.events }
          }}
          onSave={async (v) => {
            await api(orgPath(ctx, `/access/members/${m.userId}`), { method: 'PUT', body: v })
            onEdit(false)
            onChanged()
          }}
          onClose={() => onEdit(false)}
        />
      )}
    </li>
  )
}

function Groups({
  groups,
  modules,
  limit,
  onChanged,
  error,
  onRetry,
}: {
  groups?: AccessGroup[]
  modules?: AccessModule[]
  limit?: Permissions
  onChanged: () => void
  error?: unknown
  onRetry: () => void
}) {
  const ctx = useDashboard()
  const [mode, setMode] = useState<{ kind: 'new' } | { kind: 'edit'; group: AccessGroup } | null>(null)
  const [error2, setError2] = useState<string>()

  async function remove(g: AccessGroup) {
    if (!confirm(`Hapus grup "${g.name}"? Anggota yang mendapat hak dari grup ini akan kehilangan hak tersebut.`)) return
    setError2(undefined)
    try {
      await api(orgPath(ctx, `/access/groups/${g.id}`), { method: 'DELETE' })
      onChanged()
    } catch (err) {
      setError2(friendlyMessage(err))
    }
  }

  return (
    <Card className="mt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Grup hak akses</CardTitle>
          <CardDescription>Grup bawaan Nolaid bisa langsung dipakai. Buat grup sendiri untuk kebutuhan tim Anda.</CardDescription>
        </div>
        {ctx.can('org.team', 'C') && !mode && (
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setMode({ kind: 'new' })}>
            Grup baru
          </Button>
        )}
      </div>
      {error2 && <Alert className="mt-4">{error2}</Alert>}
      {error && !groups ? (
        <ErrorState className="mt-4" error={error} onRetry={onRetry} />
      ) : !groups || !modules ? (
        <Skeleton className="mt-4 h-40" />
      ) : (
        <>
          {mode && (
            <div className="mt-5 rounded-2xl bg-paper p-4">
              <p className="mb-3 font-semibold">{mode.kind === 'new' ? 'Grup baru' : `Ubah grup "${mode.group.name}"`}</p>
              <GroupEditor
                modules={modules}
                limit={limit}
                initial={mode.kind === 'edit' ? draftOf(mode.group) : undefined}
                onCancel={() => setMode(null)}
                onSubmit={async (d) => {
                  if (mode.kind === 'new') await api(orgPath(ctx, '/access/groups'), { method: 'POST', body: groupBody(d) })
                  else await api(orgPath(ctx, `/access/groups/${mode.group.id}`), { method: 'PUT', body: groupBody(d) })
                  setMode(null)
                  onChanged()
                }}
              />
            </div>
          )}
          <ul className="mt-4 divide-y divide-line">
            {groups.map((g) => (
              <li key={g.id} className="flex flex-wrap items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    {g.name}
                    {g.shared && <Badge>{g.builtin ? 'Bawaan' : 'Dari Nolaid'}</Badge>}
                  </p>
                  {g.description && <p className="text-xs text-muted">{g.description}</p>}
                  <div className="mt-2">
                    <PermissionSummary permissions={Object.fromEntries(g.modules.map((m) => [m.module, m.actions]))} modules={modules} empty="Tidak ada modul" />
                  </div>
                </div>
                {!g.shared && (
                  <div className="flex gap-1">
                    {ctx.can('org.team', 'U') && (
                      <button aria-label={`Ubah grup ${g.name}`} onClick={() => setMode({ kind: 'edit', group: g })} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink">
                        <Pencil className="size-4" />
                      </button>
                    )}
                    {ctx.can('org.team', 'D') && (
                      <button aria-label={`Hapus grup ${g.name}`} onClick={() => void remove(g)} className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger">
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}
