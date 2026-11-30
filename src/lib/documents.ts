import { ApiError, apiUrl } from './api'
import { getToken } from './session'
import type { DocumentType, OrgDocument } from './types'

export const DOC_LABEL: Record<DocumentType, string> = {
  owner_id: 'KTP pemilik / penanggung jawab',
  business_license: 'NIB / izin usaha',
  deed: 'Akta pendirian',
  tax_id: 'NPWP',
  bank_proof: 'Bukti rekening (buku tabungan / rekening koran)',
  event_permit: 'Izin keramaian / kepolisian (per event)',
  other: 'Dokumen lain',
}

export const REVIEW: Record<OrgDocument['reviewStatus'], { label: string; tone: 'warning' | 'success' | 'danger' }> = {
  pending: { label: 'Ditinjau', tone: 'warning' },
  accepted: { label: 'Disetujui', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'danger' },
}

export const ACCEPT = 'application/pdf,image/jpeg,image/png'

export const fileSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/**
 * Admin: membuka dokumen terenkripsi di tab baru. Diambil dengan token (bukan lewat URL),
 * didekripsi server, lalu ditampilkan sebagai blob lokal yang langsung dibuang.
 */
export async function openDocument(id: string) {
  const tab = window.open('', '_blank') // dibuka sinkron agar tidak diblokir popup blocker
  try {
    const token = getToken()
    const res = await fetch(apiUrl(`/admin/documents/${id}/file`), { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: 'no-store' })
    if (!res.ok) {
      const j = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null
      throw new ApiError(res.status, j?.error?.code ?? 'HTTP_ERROR', j?.error?.message ?? 'Gagal membuka dokumen')
    }
    const url = URL.createObjectURL(await res.blob())
    if (tab) {
      tab.opener = null
      tab.location.href = url
    } else window.location.assign(url)
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (e) {
    tab?.close()
    throw e
  }
}
