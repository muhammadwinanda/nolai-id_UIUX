import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { QueueState } from '@/lib/types'

interface Stored {
  token: string
  pass?: string | null
  passExpiresAt?: string | null
}

const keyOf = (slug: string) => `nolai.queue.${slug}`

function load(slug: string): Stored | null {
  try {
    return JSON.parse(sessionStorage.getItem(keyOf(slug)) ?? 'null') as Stored | null
  } catch {
    return null
  }
}
function store(slug: string, s: Stored | null) {
  try {
    if (s) sessionStorage.setItem(keyOf(slug), JSON.stringify(s))
    else sessionStorage.removeItem(keyOf(slug))
  } catch {
    // abaikan
  }
}

/**
 * Ruang tunggu virtual (POST /events/:slug/queue → GET …/queue/status).
 * Nomor antrean & pass disimpan di sessionStorage, jadi muat ulang halaman tidak membuat
 * pelari kehilangan nomornya.
 */
export function useQueue(slug: string, enabled: boolean) {
  const [state, setState] = useState<QueueState | null>(null)
  const [stored, setStored] = useState<Stored | null>(() => load(slug))
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<unknown>()
  /** Jumlah orang di depan saat pertama kali dicek — dasar bilah kemajuan. */
  const [firstAhead, setFirstAhead] = useState<number | null>(null)

  const update = useCallback(
    (s: Stored | null) => {
      store(slug, s)
      setStored(s)
    },
    [slug],
  )

  // Pass kedaluwarsa → buang
  const passValid = !!stored?.pass && (!stored.passExpiresAt || new Date(stored.passExpiresAt).getTime() > Date.now())

  const join = useCallback(async () => {
    setJoining(true)
    setError(undefined)
    try {
      const r = await api<QueueState>(`/events/${slug}/queue`, { method: 'POST' })
      setState(r)
      if (r.enabled && r.token) {
        setFirstAhead(r.ahead ?? null)
        update({ token: r.token, pass: r.pass ?? null, passExpiresAt: r.passExpiresAt ?? null })
      }
    } catch (e) {
      setError(e)
    } finally {
      setJoining(false)
    }
  }, [slug, update])

  // Polling posisi sampai mendapat pass
  useEffect(() => {
    if (!enabled || !stored?.token || passValid) return
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      try {
        const r = await api<QueueState>(`/events/${slug}/queue/status`, { query: { token: stored.token } })
        if (!alive) return
        setState(r)
        setError(undefined)
        if (r.ahead != null) setFirstAhead((f) => f ?? r.ahead!)
        if (!r.enabled) return update(null) // ruang tunggu dimatikan → langsung isi formulir
        if (r.pass) return update({ token: stored.token, pass: r.pass, passExpiresAt: r.passExpiresAt })
        if (r.used) return update(null)
        timer = setTimeout(tick, (r.pollAfterSeconds ?? 3) * 1000)
      } catch (e) {
        if (!alive) return
        setError(e)
        timer = setTimeout(tick, 5000)
      }
    }
    void tick()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [enabled, slug, stored?.token, passValid, update])

  /** Pass ditolak/kedaluwarsa/terpakai → antre ulang. */
  const reset = useCallback(() => {
    setFirstAhead(null)
    setState(null)
    update(null)
  }, [update])

  /** Pesanan berhasil → giliran ini selesai. */
  const finish = reset

  const progress =
    state?.ahead != null && firstAhead ? Math.min(Math.max(1 - state.ahead / firstAhead, 0), 1) : state?.admitted ? 1 : 0

  return {
    /** Boleh membuka formulir: tidak ada ruang tunggu, atau sudah punya pass yang berlaku. */
    canRegister: !enabled || passValid,
    pass: passValid ? stored!.pass! : null,
    passExpiresAt: passValid ? (stored!.passExpiresAt ?? null) : null,
    waiting: enabled && !!stored?.token && !passValid,
    state,
    progress,
    joining,
    error,
    join,
    reset,
    finish,
  }
}
