import nacl from 'tweetnacl'

/**
 * Clau de xifratge de les dades de salut (32 bytes, XSalsa20-Poly1305).
 *
 * - Sense PIN: la clau es genera al primer ús i es guarda al dispositiu. Protegeix contra
 *   còpies de la base de dades (còpies de seguretat, eines que llegeixen IndexedDB), no contra
 *   algú que tingui el mòbil desbloquejat.
 * - Amb PIN: la clau es guarda xifrada amb una clau derivada del PIN (PBKDF2-SHA256, 310.000
 *   iteracions) i només viu a la memòria mentre l'app és oberta.
 */

const KEY_PLAIN = 'clariana:key'
const KEY_WRAPPED = 'clariana:key-pin'

let current: Uint8Array | null = null

/** localStorage al navegador; a la memòria als scripts de Node (check-model). */
const mem = new Map<string, string>()
const store =
  typeof localStorage !== 'undefined'
    ? localStorage
    : { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) }

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export function dataKey(): Uint8Array {
  if (!current) throw new Error('Clau de dades no carregada')
  return current
}

export const hasPin = () => store.getItem(KEY_WRAPPED) !== null

/** Carrega la clau sense PIN (o en crea una). Retorna false si cal PIN. */
export function loadKey(): boolean {
  if (current) return true
  if (hasPin()) return false
  const saved = store.getItem(KEY_PLAIN)
  if (saved) current = unb64(saved)
  else {
    current = nacl.randomBytes(32)
    store.setItem(KEY_PLAIN, b64(current))
  }
  return true
}

async function pinKey(pin: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 310_000 }, base, 256)
  return new Uint8Array(bits)
}

/** Desbloqueja amb el PIN. Retorna false si el PIN no és correcte. */
export async function unlock(pin: string): Promise<boolean> {
  const raw = store.getItem(KEY_WRAPPED)
  if (!raw) return loadKey()
  const { salt, nonce, box } = JSON.parse(raw)
  const k = await pinKey(pin, unb64(salt))
  const opened = nacl.secretbox.open(unb64(box), unb64(nonce), k)
  if (!opened) return false
  current = opened
  return true
}

/** Activa el PIN: la clau deixa d'estar guardada en clar. */
export async function setPin(pin: string) {
  const key = dataKey()
  const salt = nacl.randomBytes(16)
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength)
  const k = await pinKey(pin, salt)
  store.setItem(KEY_WRAPPED, JSON.stringify({ salt: b64(salt), nonce: b64(nonce), box: b64(nacl.secretbox(key, nonce, k)) }))
  store.removeItem(KEY_PLAIN)
}

/** Treu el PIN (cal estar desbloquejat). */
export function removePin() {
  const key = dataKey()
  store.setItem(KEY_PLAIN, b64(key))
  store.removeItem(KEY_WRAPPED)
}

/** Esborra les claus: les dades xifrades queden il·legibles per sempre. */
export function forgetKeys() {
  current = null
  store.removeItem(KEY_PLAIN)
  store.removeItem(KEY_WRAPPED)
}

const enc = new TextEncoder()
const dec = new TextDecoder()

export function seal(value: unknown): string {
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength)
  const box = nacl.secretbox(enc.encode(JSON.stringify(value)), nonce, dataKey())
  const out = new Uint8Array(nonce.length + box.length)
  out.set(nonce)
  out.set(box, nonce.length)
  return b64(out)
}

export function open<T>(sealed: string): T {
  const all = unb64(sealed)
  const nonce = all.slice(0, nacl.secretbox.nonceLength)
  const plain = nacl.secretbox.open(all.slice(nonce.length), nonce, dataKey())
  if (!plain) throw new Error('No es pot desxifrar: clau incorrecta')
  return JSON.parse(dec.decode(plain))
}
