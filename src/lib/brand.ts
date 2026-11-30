import type { CSSProperties } from 'react'

/** Warna white-label penyelenggara menggantikan token brand di halaman event. */
export function brandVars(primary: string, accent: string): CSSProperties {
  return {
    '--color-brand-600': primary,
    '--color-brand-700': `color-mix(in srgb, ${primary} 80%, black)`,
    '--color-brand-200': `color-mix(in srgb, ${primary} 35%, white)`,
    '--color-brand-50': `color-mix(in srgb, ${primary} 8%, white)`,
    '--color-accent-500': accent,
    '--color-accent-600': `color-mix(in srgb, ${accent} 85%, black)`,
  } as CSSProperties
}
