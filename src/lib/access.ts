import type { AccessAction, AccessGroup, Me, Permissions } from './types'

/**
 * Pemeriksaan hak akses di UI — hanya untuk menyembunyikan menu & tombol.
 * Backend tetap memeriksa setiap endpoint (403 bila tidak berhak).
 */
export const can = (p: Permissions | undefined, module: string, action: AccessAction = 'R') => (p?.[module] ?? '').includes(action)

/** Punya akses panel admin Nolaid (super admin atau minimal satu hak platform). */
export const hasPlatformAccess = (me: Me | undefined) => !!me && (me.platform.superAdmin || Object.keys(me.platform.permissions).length > 0)

export const ACTIONS: readonly AccessAction[] = ['C', 'R', 'U', 'D']
export const ACTION_LABEL: Record<AccessAction, string> = { C: 'Tambah', R: 'Lihat', U: 'Ubah', D: 'Hapus' }

export const roleLabel = (role: string) => (role === 'owner' ? 'Pemilik' : 'Anggota')

/** Isian editor grup. */
export interface GroupDraft {
  name: string
  description: string
  modules: Record<string, string> // kode modul → aksi, mis. "RU"
}

/** GroupDraft → body POST/PUT …/groups */
export const groupBody = (d: GroupDraft) => ({
  name: d.name.trim(),
  description: d.description.trim() || undefined,
  modules: Object.entries(d.modules).map(([module, actions]) => ({ module, actions })),
})

/** AccessGroup → GroupDraft (untuk mengubah) */
export const draftOf = (g: AccessGroup): GroupDraft => ({ name: g.name, description: g.description ?? '', modules: Object.fromEntries(g.modules.map((m) => [m.module, m.actions])) })
