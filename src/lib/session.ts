import { useSyncExternalStore } from 'react'
import type { User } from './types'

/** Sesi login (token JWT dari /auth/login) disimpan di localStorage. */
const KEY = 'nolai.session'

interface Session {
  token: string
  user: User
}

const listeners = new Set<() => void>()
let cache: Session | null | undefined

function read(): Session | null {
  if (cache !== undefined) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null
  } catch {
    cache = null
  }
  return cache
}

function write(s: Session | null) {
  cache = s
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  } catch {
    // mode privat / penyimpanan penuh: sesi hanya bertahan selama tab terbuka
  }
  listeners.forEach((l) => l())
}

export const getToken = () => read()?.token ?? null
export const signIn = (s: Session) => write(s)
export const signOut = () => write(null)

export function useSession() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => null,
  )
}

/* --------- Pesanan yang pernah dibuat di perangkat ini (untuk "Pesanan saya") --------- */

const ORDERS = 'nolai.orders'
export interface SavedOrder {
  code: string
  email: string
  event: string
  at: string
}

export function savedOrders(): SavedOrder[] {
  try {
    return JSON.parse(localStorage.getItem(ORDERS) ?? '[]') as SavedOrder[]
  } catch {
    return []
  }
}

export function saveOrder(o: SavedOrder) {
  try {
    const list = [o, ...savedOrders().filter((x) => x.code !== o.code)].slice(0, 20)
    localStorage.setItem(ORDERS, JSON.stringify(list))
  } catch {
    // abaikan
  }
}
