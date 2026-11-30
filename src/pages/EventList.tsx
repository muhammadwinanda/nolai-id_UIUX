import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Search } from 'lucide-react'
import { EventCard } from '@/components/EventCard'
import { ErrorState, Skeleton } from '@/components/States'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { EventSummary, Region } from '@/lib/types'
import { useApi } from '@/lib/useApi'

export default function EventList() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const regionId = params.get('wilayah') ?? ''
  const [text, setText] = useState(q)

  // Pencarian dikirim ke server setelah pengguna berhenti mengetik
  useEffect(() => {
    const t = setTimeout(() => {
      if (text !== q) setParams((p) => (text ? (p.set('q', text), p) : (p.delete('q'), p)), { replace: true })
    }, 350)
    return () => clearTimeout(t)
  }, [text, q, setParams])

  const regions = useApi('regions', (signal) => api<Region[]>('/regions', { signal }))
  const list = useApi(`events:${q}:${regionId}`, (signal) => api<EventSummary[]>('/events', { query: { q, regionId }, signal }))

  const setRegion = (id: string) => setParams((p) => (id ? (p.set('wilayah', id), p) : (p.delete('wilayah'), p)))

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="display text-4xl sm:text-5xl">Semua event</h1>
      <p className="mt-2 text-muted">Event lari di Kalimantan Selatan — pilih, daftar, dan bayar di satu tempat.</p>
      <div className="mt-6 flex flex-col gap-3">
        <label className="relative flex max-w-md flex-1 items-center">
          <Search className="pointer-events-none absolute left-3.5 size-4 text-muted" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cari nama event, tempat, atau kota"
            className="h-11 w-full rounded-xl bg-surface pr-4 pl-10 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-600 focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {[{ id: '', name: 'Semua wilayah' }, ...(regions.data ?? []).map((r) => ({ id: String(r.id), name: r.name.replace(/^Kabupaten /, 'Kab. ') }))].map((r) => (
            <button
              key={r.id}
              onClick={() => setRegion(r.id)}
              className={cn(
                'h-9 rounded-full px-4 text-sm font-semibold ring-1 transition',
                regionId === r.id ? 'bg-brand-600 text-white ring-brand-600' : 'bg-surface ring-line hover:ring-brand-200',
              )}
            >
              {r.name}
            </button>
          ))}
        </div>
      </div>

      {list.error && !list.data ? (
        <ErrorState className="mt-8" error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-80" />
          ))}
        </div>
      ) : list.data.length ? (
        <div className={cn('mt-8 grid gap-6 transition-opacity md:grid-cols-2 lg:grid-cols-3', list.loading && 'opacity-60')}>
          {list.data.map((e) => (
            <EventCard key={e.slug} event={e} />
          ))}
        </div>
      ) : (
        <p className="mt-16 text-center text-muted">Tidak ada event yang cocok dengan pencarian.</p>
      )}
    </main>
  )
}
