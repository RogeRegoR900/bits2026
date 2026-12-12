import nacl from 'tweetnacl'

/**
 * Revocar un enllaç. L'estat continua viatjant dins del fragment (#): el servidor només guarda
 * la llista d'identificadors aturats, sense cap dada de salut.
 * L'identificador surt de la clau (hash), i només qui té la clau (qui l'ha creat) el pot aturar.
 */

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

/** Identificador públic d'una clau: els primers 12 caràcters del seu SHA-512 (igual que al Worker). */
export const idOfKey = (key: string) => hex(nacl.hash(new TextEncoder().encode(key))).slice(0, 12)

/** Clau nova (secreta, es queda al dispositiu) i el seu identificador (va dins de l'enllaç). */
export function newIdentity() {
  const key = hex(crypto.getRandomValues(new Uint8Array(16)))
  return { key, id: idOfKey(key) }
}

const PENDING = 'clariana:share-revoke-pending'
const pending = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(PENDING) ?? '[]') as string[]
  } catch {
    return []
  }
}

/** Envia les revocacions pendents (si no hi havia connexió, es tornen a provar a la propera obertura). */
export async function flushRevokes() {
  const left: string[] = []
  for (const key of pending()) {
    try {
      const r = await fetch('/api/revoke', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key }) })
      if (!r.ok && r.status >= 500) left.push(key)
    } catch {
      left.push(key)
    }
  }
  localStorage.setItem(PENDING, JSON.stringify(left))
}

export function revoke(key: string) {
  localStorage.setItem(PENDING, JSON.stringify([...new Set([...pending(), key])]))
  return flushRevokes()
}

/** Per a qui obre l'enllaç. Sense connexió o sense servidor (en local), es dona per bo. */
export async function isRevoked(id: string): Promise<boolean> {
  if (!/^[0-9a-f]{12}$/.test(id)) return false
  try {
    const r = await fetch(`/api/revoked/${id}`, { cache: 'no-store' })
    const j = (await r.json()) as { revoked?: unknown }
    return j.revoked === true
  } catch {
    return false
  }
}
