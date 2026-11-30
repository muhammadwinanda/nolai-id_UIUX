import { api } from './api'
import type { MediaItem } from './types'
import { useApi } from './useApi'

/** Media satu event (foto di server + video YouTube). `base` = /organizer/:id/events/:eventId */
export function useEventMedia(base: string | null) {
  return useApi(base ? `media:${base}` : null, (signal) => api<MediaItem[]>(`${base}/media`, { signal }))
}
