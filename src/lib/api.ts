import { getToken } from './session'

/**
 * Alamat backend. Kosong = origin yang sama (saat `npm run dev`, Vite meneruskan /v1 ke
 * http://localhost:3000 — lihat vite.config.ts). Untuk produksi isi VITE_API_URL, mis.
 * https://api.nolai.id
 */
const BASE = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/v1`

/** Galat dari API: `code` untuk program, `message` (bahasa Indonesia) untuk ditampilkan. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown
  /** Detik yang harus ditunggu (HTTP 429). */
  readonly retryAfter?: number

  constructor(status: number, code: string, message: string, details?: unknown, retryAfter?: number) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
    this.retryAfter = retryAfter
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  query?: Record<string, string | number | undefined | null>
  signal?: AbortSignal
  /** Kirim token login bila ada (bawaan: ya). */
  auth?: boolean
}

export function apiUrl(path: string, query?: Options['query']) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v != null && v !== '') qs.set(k, String(v))
  const s = qs.toString()
  return `${BASE}${path}${s ? `?${s}` : ''}`
}

/** Memanggil API dan mengembalikan isi `data`. Gagal → ApiError. */
export async function api<T>(path: string, o: Options = {}): Promise<T> {
  return ((await request<{ data: T }>(path, o)) ?? ({} as { data: T })).data
}

/** Seperti `api`, tetapi mengembalikan seluruh isi respons (untuk `{ data, meta }`). */
export const apiPage = <T, M = { page: number; perPage: number; total: number }>(path: string, o: Options = {}) =>
  request<{ data: T[]; meta: M }>(path, o)

/** Unduh berkas (mis. CSV peserta) dengan token login. */
export async function download(path: string, filename: string, query?: Options['query']) {
  const token = getToken()
  const res = await fetch(apiUrl(path, query), { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null
    throw new ApiError(res.status, j?.error?.code ?? 'HTTP_ERROR', j?.error?.message ?? 'Gagal mengunduh berkas')
  }
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function request<R>(path: string, o: Options): Promise<R> {
  const headers: Record<string, string> = { Accept: 'application/json', ...o.headers }
  const isForm = o.body instanceof FormData
  // FormData: biarkan browser menetapkan Content-Type multipart beserta boundary-nya.
  if (o.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  const token = o.auth === false ? null : getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(apiUrl(path, o.query), {
      method: o.method ?? 'GET',
      headers,
      body: o.body === undefined ? undefined : isForm ? (o.body as FormData) : JSON.stringify(o.body),
      signal: o.signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.')
  }

  const json = (await res.json().catch(() => null)) as (R & { error?: { code: string; message: string; details?: unknown } }) | null
  if (!res.ok) {
    const retry = Number(res.headers.get('Retry-After')) || undefined
    const err = json?.error
    throw new ApiError(res.status, err?.code ?? 'HTTP_ERROR', err?.message ?? `Terjadi kesalahan (${res.status})`, err?.details, retry)
  }
  return json as R
}

/** Pesan yang lebih ramah untuk beberapa kode galat; selain itu pakai pesan dari server. */
export function friendlyMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Terjadi kesalahan tak terduga. Silakan coba lagi.'
  switch (e.code) {
    case 'RATE_LIMITED':
      return `Terlalu banyak percobaan. Coba lagi dalam ${e.retryAfter ?? 60} detik.`
    case 'INTERNAL_ERROR':
      return 'Server sedang bermasalah. Silakan coba beberapa saat lagi.'
    default:
      return e.message
  }
}
