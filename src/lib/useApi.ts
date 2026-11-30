import { useCallback, useEffect, useEffectEvent, useState } from 'react'

/**
 * Memuat data sekali saat `key` berubah. `key = null` → tidak memuat.
 * `reload()` memuat ulang tanpa mengosongkan data lama (tidak berkedip).
 */
export function useApi<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: key != null })
  const run = useEffectEvent((signal: AbortSignal) => load(signal))
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (key == null) return
    const ctrl = new AbortController()
    setState((s) => ({ ...s, loading: true }))
    run(ctrl.signal)
      .then((data) => setState({ data, loading: false }))
      .catch((error: unknown) => {
        if ((error as Error).name !== 'AbortError') setState((s) => ({ data: s.data, error, loading: false }))
      })
    return () => ctrl.abort()
  }, [key, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, reload }
}
