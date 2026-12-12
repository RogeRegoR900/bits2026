import { useSyncExternalStore } from 'react'
import { isExpired, type ShareOptions, type ShareSpan } from './link'
import { flushRevokes, revoke } from './revoke'

/**
 * Enllaços actius de qui comparteix, guardats només en aquest dispositiu (no hi ha servidor).
 * No contenen dades de salut: només el nom, les opcions, l'URL per tornar-lo a enviar i la clau per aturar-lo.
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
  /** Clau secreta per revocar-lo (els enllaços d'abans no en tenen). */
  key?: string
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
/** Treu l'enllaç de la llista i el revoca: qui l'obri a partir d'ara veurà que ja no està actiu. */
export function stopLink(id: string) {
  const key = cache.find((l) => l.id === id)?.key
  write(cache.filter((l) => l.id !== id))
  if (key) void revoke(key)
}
void flushRevokes()

export function useActiveLinks() {
  const all = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => cache,
  )
  return all.filter((l) => !isExpired(l))
}
