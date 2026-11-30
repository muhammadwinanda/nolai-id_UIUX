import { useState } from 'react'
import { KeyRound, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { GroupEditor, PermissionSummary } from '@/components/access/AccessEditors'
import { AccessMatrix } from '@/components/access/AccessMatrix'
import { UserAccessDialog } from '@/components/access/UserAccessDialog'
import { Alert, ErrorState, Skeleton } from '@/components/States'
import { Badge, Button, Card, CardDescription, CardTitle, Input } from '@/components/ui'
import { can, draftOf, groupBody } from '@/lib/access'
import { api, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { AccessGrant, AccessGroup, AccessGroupRef, AccessModule, Me, Permissions } from '@/lib/types'
import { useApi } from '@/lib/useApi'

interface TeamUser {
  id: string
  fullName: string
  email: string
  superAdmin: boolean
  hasGrant: boolean
  permissions?: Permissions
  groups?: AccessGroupRef[]
}

/** Hak akses tim Nolaid (grup platform) dan templat grup untuk semua penyelenggara. */
export default function AdminAccess() {
  const me = useApi('me', (signal) => api<Me>('/auth/me', { signal }))
  const groups = useApi('admin-access-groups', (signal) => api<AccessGroup[]>('/admin/access/groups', { signal }))
  const pfModules = useApi('admin-modules:platform', (signal) => api<AccessModule[]>('/admin/access/modules', { query: { scope: 'platform' }, signal }))
  const orgModules = useApi('admin-modules:organizer', (signal) => api<AccessModule[]>('/admin/access/modules', { query: { scope: 'organizer' }, signal }))
  const [tab, setTab] = useState<'team' | 'matrix' | 'groups'>('team')

  const p = me.data?.platform
  if (p && !can(p.permissions, 'admin.access')) return <p className="mx-auto max-w-6xl text-muted">Anda tidak punya akses ke pengaturan hak akses.</p>
  // Bukan super admin: hanya bisa memberi hak yang dimiliki sendiri (backend menolak selebihnya)
  const limit: Permissions | undefined = p?.superAdmin ? undefined : p?.permissions

  const error = groups.error ?? pfModules.error ?? orgModules.error
  const ready = groups.data && pfModules.data && orgModules.data && me.data

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="display text-3xl">Hak akses</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Semua hak tim Nolaid berasal dari baris-baris <b>grup platform</b>, termasuk admin@nolai.id yang memegang grup <b>Super Admin</b>, jadi haknya tetap bisa diedit. <b>Super admin</b> = memegang modul "Hak akses" penuh (C/R/U/D); sistem menolak perubahan yang membuat tidak ada lagi super admin. Akun baru yang mendaftar tidak punya hak apa pun sampai diberi grup. Grup <b>penyelenggara</b> di sini menjadi templat bersama untuk semua penyelenggara.
      </p>
      <div className="mt-5 flex gap-1">
        {(
          [
            ['team', 'Tim Nolaid'],
            ['matrix', 'Siapa bisa apa'],
            ['groups', 'Grup'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn('rounded-full px-4 py-1.5 text-sm font-semibold transition', tab === k ? 'bg-ink text-white' : 'text-muted hover:bg-ink/5 hover:text-ink')}>
            {l}
          </button>
        ))}
      </div>
      {error && !ready ? (
        <ErrorState
          className="mt-6"
          error={error}
          onRetry={() => {
            groups.reload()
            pfModules.reload()
            orgModules.reload()
          }}
        />
      ) : !ready ? (
        <Skeleton className="mt-6 h-64" />
      ) : tab === 'matrix' ? (
        <MatrixTab modules={pfModules.data!} myId={me.data!.id} />
      ) : tab === 'team' ? (
        <TeamTab groups={groups.data!.filter((g) => g.scope === 'platform')} modules={pfModules.data!} limit={limit} canEdit={can(p!.permissions, 'admin.access', 'U')} myId={me.data!.id} />
      ) : (
        <GroupsTab groups={groups.data!} modules={{ platform: pfModules.data!, organizer: orgModules.data! }} limit={limit} permissions={p!.permissions} onChanged={groups.reload} />
      )}
    </div>
  )
}

/** Matriks hak platform: super admin + semua akun yang punya hak platform. */
function MatrixTab({ modules, myId }: { modules: AccessModule[]; myId: string }) {
  const users = useApi('admin-access-users:', (signal) => api<TeamUser[]>('/admin/access/users', { query: { q: '' }, signal }))
  return (
    <Card className="mt-6 overflow-hidden p-0">
      <div className="p-6 pb-4">
        <CardTitle>Siapa bisa apa di panel admin</CardTitle>
        <CardDescription>Hak efektif setiap email tim Nolaid: gabungan semua grup platform yang dipegangnya. Hak di dasbor penyelenggara diatur terpisah oleh tiap penyelenggara.</CardDescription>
      </div>
      {users.error && !users.data ? (
        <ErrorState className="m-6" error={users.error} onRetry={users.reload} />
      ) : !users.data ? (
        <Skeleton className="m-6 h-32" />
      ) : (
        <AccessMatrix
          modules={modules}
          rows={users.data.map((u) => ({
            id: u.id,
            fullName: u.fullName,
            email: u.email,
            full: false,
            fullLabel: '',
            permissions: u.permissions ?? {},
            groups: u.groups ?? [],
            self: u.id === myId,
          }))}
        />
      )}
    </Card>
  )
}

function TeamTab({ groups, modules, limit, canEdit, myId }: { groups: AccessGroup[]; modules: AccessModule[]; limit?: Permissions; canEdit: boolean; myId: string }) {
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const users = useApi(`admin-access-users:${search}`, (signal) => api<TeamUser[]>('/admin/access/users', { query: { q: search }, signal }))
  const [editing, setEditing] = useState<string | null>(null)

  return (
    <Card className="mt-6 overflow-hidden p-0">
      <div className="p-6 pb-4">
        <CardTitle>Tim Nolaid</CardTitle>
        <CardDescription>Tanpa pencarian: daftar super admin dan akun yang punya hak platform. Cari email/nama untuk menambahkan akun lain.</CardDescription>
        <form
          className="mt-4 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setSearch(q.trim())
          }}
        >
          <div className="flex-1">
            <Input label="Cari akun" value={q} onChange={(e) => setQ(e.target.value)} placeholder="email atau nama" />
          </div>
          <Button type="submit" variant="secondary" icon={<Search className="size-4" />}>
            Cari
          </Button>
        </form>
      </div>
      {users.error && !users.data ? (
        <ErrorState className="m-6" error={users.error} onRetry={users.reload} />
      ) : !users.data ? (
        <Skeleton className="m-6 h-32" />
      ) : !users.data.length ? (
        <p className="border-t border-line px-6 py-6 text-sm text-muted">Tidak ada akun yang cocok.</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {users.data.map((u) => (
            <UserRow
              key={u.id}
              u={u}
              groups={groups}
              modules={modules}
              limit={limit}
              canEdit={canEdit && (u.id !== myId || !limit)}
              editing={editing === u.id}
              onEdit={(on) => setEditing(on ? u.id : null)}
              onChanged={users.reload}
            />
          ))}
        </ul>
      )}
    </Card>
  )
}

function UserRow({
  u,
  groups,
  modules,
  limit,
  canEdit,
  editing,
  onEdit,
  onChanged,
}: {
  u: TeamUser
  groups: AccessGroup[]
  modules: AccessModule[]
  limit?: Permissions
  canEdit: boolean
  editing: boolean
  onEdit: (on: boolean) => void
  onChanged: () => void
}) {
  const detail = useApi(`admin-access-user:${u.id}`, (signal) => api<{ grants: AccessGrant[]; permissions: Permissions }>(`/admin/access/users/${u.id}`, { signal }))
  return (
    <li className="px-6 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">
            {u.fullName}
            {u.superAdmin && <Badge tone="brand">Super admin</Badge>}
          </p>
          <p className="truncate text-xs text-muted">{u.email}</p>
          <div className="mt-2">{detail.data ? <PermissionSummary permissions={detail.data.permissions} modules={modules} empty="Belum ada hak platform" /> : null}</div>
        </div>
        {canEdit && !editing && (
          <Button size="sm" variant="secondary" icon={<KeyRound className="size-4" />} onClick={() => onEdit(true)}>
            Atur akses
          </Button>
        )}
      </div>
      {editing && (
        <UserAccessDialog
          user={{ name: u.fullName, detail: `Email : ${u.email}` }}
          groups={groups}
          modules={modules}
          limit={limit}
          load={async () => {
            const d = await api<{ grants: AccessGrant[] }>(`/admin/access/users/${u.id}`)
            return { grants: d.grants.filter((g) => g.active).map((g) => g.grantId) }
          }}
          onSave={async (v) => {
            await api(`/admin/access/users/${u.id}`, { method: 'PUT', body: { grants: v.grants } })
            onEdit(false)
            onChanged()
            detail.reload()
          }}
          onClose={() => onEdit(false)}
        />
      )}
    </li>
  )
}

function GroupsTab({
  groups,
  modules,
  limit,
  permissions,
  onChanged,
}: {
  groups: AccessGroup[]
  modules: Record<'platform' | 'organizer', AccessModule[]>
  limit?: Permissions
  permissions: Permissions
  onChanged: () => void
}) {
  const [mode, setMode] = useState<{ kind: 'new'; scope: 'platform' | 'organizer' } | { kind: 'edit'; group: AccessGroup } | null>(null)
  const [error, setError] = useState<string>()
  const scope = mode?.kind === 'new' ? mode.scope : mode?.group.scope

  async function remove(g: AccessGroup) {
    if (!confirm(`Hapus grup "${g.name}"? Semua pengguna yang mendapat hak dari grup ini akan kehilangan hak tersebut.`)) return
    setError(undefined)
    try {
      await api(`/admin/access/groups/${g.id}`, { method: 'DELETE' })
      onChanged()
    } catch (err) {
      setError(friendlyMessage(err))
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      {error && <Alert>{error}</Alert>}
      {mode && scope && (
        <Card>
          <CardTitle>{mode.kind === 'new' ? `Grup ${scope === 'platform' ? 'platform' : 'penyelenggara'} baru` : `Ubah grup "${mode.group.name}"`}</CardTitle>
          <div className="mt-4">
            <GroupEditor
              modules={modules[scope]}
              // Templat penyelenggara tidak dibatasi hak platform pemberi
              limit={scope === 'platform' ? limit : undefined}
              initial={mode.kind === 'edit' ? draftOf(mode.group) : undefined}
              onCancel={() => setMode(null)}
              onSubmit={async (d) => {
                if (mode.kind === 'new') await api('/admin/access/groups', { method: 'POST', body: { ...groupBody(d), scope } })
                else await api(`/admin/access/groups/${mode.group.id}`, { method: 'PUT', body: groupBody(d) })
                setMode(null)
                onChanged()
              }}
            />
          </div>
        </Card>
      )}
      {(['platform', 'organizer'] as const).map((s) => (
        <Card key={s}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{s === 'platform' ? 'Grup tim Nolaid' : 'Templat grup penyelenggara'}</CardTitle>
              <CardDescription>{s === 'platform' ? 'Diberikan ke akun tim Nolaid di tab "Tim Nolaid".' : 'Tersedia di menu Tim & hak akses setiap penyelenggara (tidak bisa diubah penyelenggara).'}</CardDescription>
            </div>
            {can(permissions, 'admin.access', 'C') && !mode && (
              <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setMode({ kind: 'new', scope: s })}>
                Grup baru
              </Button>
            )}
          </div>
          <ul className="mt-4 divide-y divide-line">
            {groups
              .filter((g) => g.scope === s)
              .map((g) => (
                <li key={g.id} className="flex flex-wrap items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold">
                      {g.name}
                      {g.builtin && <Badge>Bawaan</Badge>}
                    </p>
                    {g.description && <p className="text-xs text-muted">{g.description}</p>}
                    <div className="mt-2">
                      <PermissionSummary permissions={Object.fromEntries(g.modules.map((m) => [m.module, m.actions]))} modules={modules[s]} empty="Tidak ada modul" />
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {can(permissions, 'admin.access', 'U') && (
                      <button aria-label={`Ubah grup ${g.name}`} onClick={() => setMode({ kind: 'edit', group: g })} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink">
                        <Pencil className="size-4" />
                      </button>
                    )}
                    {can(permissions, 'admin.access', 'D') && !g.builtin && (
                      <button aria-label={`Hapus grup ${g.name}`} onClick={() => void remove(g)} className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger">
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}
