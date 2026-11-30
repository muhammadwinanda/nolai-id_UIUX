import type { MediaRef } from './types'

const API_ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

/** URL foto dari server (`/v1/media/:id`) → alamat lengkap sesuai VITE_API_URL. */
export const mediaSrc = (url: string) => (url.startsWith('/v1/') ? `${API_ORIGIN}${url}` : url)

/** Embed tanpa cookie pelacak (youtube-nocookie). */
export const youtubeEmbed = (id: string, autoplay = false) => `https://www.youtube-nocookie.com/embed/${id}?rel=0${autoplay ? '&autoplay=1' : ''}`
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
export const youtubeWatch = (id: string) => `https://youtu.be/${id}`

/** Gambar kecil untuk daftar: foto itu sendiri, atau thumbnail YouTube. */
export const mediaThumb = (m: MediaRef) => (m.kind === 'image' ? mediaSrc(m.url) : youtubeThumb(m.youtubeId))

/** Sama dengan youtubeId() di backend: menerima youtu.be, watch?v=, /shorts/, /embed/, atau id 11 karakter. */
export function youtubeId(input: string): string | null {
  const s = input.trim()
  if (/^[\w-]{11}$/.test(s)) return s
  try {
    const u = new URL(s)
    const host = u.hostname.replace(/^www\.|^m\./, '')
    if (host === 'youtu.be') return /^[\w-]{11}$/.test(u.pathname.slice(1)) ? u.pathname.slice(1) : null
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v')
      if (v && /^[\w-]{11}$/.test(v)) return v
      const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)
      return m ? m[1] : null
    }
  } catch {
    return null
  }
  return null
}
