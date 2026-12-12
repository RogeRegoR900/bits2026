import { useSyncExternalStore } from 'react'
import { isExpired, type ShareOptions, type ShareSpan } from './link'

/**
 * Enllaços actius de qui comparteix, guardats només en aquest dispositiu (no hi ha servidor).
 * No contenen dades de salut: només el nom, les opcions i l'URL per tornar-lo a enviar.
 */
export interface ActiveLink {
  id: string
  label: string
  url: string
  t: number
  x: number | null
  s: ShareSpan
  k: boolean
  /** El dia, si l'enllaç és d'un dia concret. */
  d?: string
  /** Les opcions triades, per poder-lo editar. */
  o?: ShareOptions
}

const KEY = 'clariana:share-links'
const listeners = new Set<() => void>()
let cache: ActiveLink[] = read()

function read(): ActiveLink[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '[]') as ActiveLink[]
    return all.filter((l) => !isExpired(l))
  } catch {
    return []
  }
}

function write(next: ActiveLink[]) {
  cache = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

export const addLink = (l: ActiveLink) => write([l, ...cache.filter((x) => x.id !== l.id)])
export const renameLink = (id: string, label: string) => write(cache.map((l) => (l.id === id ? { ...l, label, o: l.o && { ...l.o, label } } : l)))
export const stopLink = (id: string) => write(cache.filter((l) => l.id !== id))

export function useActiveLinks() {
  const all = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => cache,
  )
  return all.filter((l) => !isExpired(l))
}
