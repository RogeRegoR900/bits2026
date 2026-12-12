/**
 * Veu amb el que ja porta el dispositiu, sense res de nou a instal·lar ni cap veu pròpia:
 *  - Parlar: speechSynthesis, amb les veus del sistema (Android, Windows, macOS i iOS en porten de catalanes).
 *  - Escoltar: SpeechRecognition (Chrome, Edge, Safari). Si el navegador ho pot fer al dispositiu, ho fa
 *    allà (`processLocally`); si no, l'àudio passa pel seu servei de veu. Per això només s'escolta quan
 *    la persona toca el micro, i mai en segon pla.
 */

const LANG = 'ca-ES'

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

/* ---------- Parlar ---------- */

let voice: SpeechSynthesisVoice | null | undefined
function pickVoice() {
  if (voice !== undefined && voice !== null) return voice
  const all = speechSynthesis.getVoices()
  if (!all.length) return null // encara es carreguen: el navegador triarà per `lang`
  voice = all.find((v) => v.lang.toLowerCase().startsWith('ca') && v.localService) ?? all.find((v) => v.lang.toLowerCase().startsWith('ca')) ?? null
  return voice
}
if (canSpeak) speechSynthesis.addEventListener?.('voiceschanged', () => (voice = undefined))

/** Si el dispositiu té alguna veu instal·lada (n'hi ha que tenen l'API però cap veu). */
let voices: Promise<boolean> | undefined
export function hasVoices(): Promise<boolean> {
  voices ??= new Promise((resolve) => {
    if (!canSpeak) return resolve(false)
    if (speechSynthesis.getVoices().length) return resolve(true)
    // Les veus es carreguen tard: s'espera l'avís, amb un límit.
    const t = setTimeout(() => resolve(speechSynthesis.getVoices().length > 0), 2000)
    speechSynthesis.addEventListener?.('voiceschanged', () => (clearTimeout(t), resolve(speechSynthesis.getVoices().length > 0)), { once: true })
  })
  return voices
}

/** El text de la pantalla, preparat per dir-lo: unitats en paraules i res de símbols. */
export function forSpeech(text: string) {
  return text
    .replace(/(\d)\s*h\b/g, '$1 hores')
    .replace(/(\d)\s*min\b/g, '$1 minuts')
    .replace(/(\d)\s*€/g, '$1 euros')
    .replace(/(\d)\s*%/g, '$1 per cent')
    .replace(/(\d)\s*°C?/g, '$1 graus')
    .replace(/(\d)\.(\d{3})\b/g, '$1$2') // 7.973 → 7973
    .replace(/[·•|]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Diu el text i resol quan acaba (o si es talla). Talla el que estigués dient abans. */
export function speak(text: string): Promise<void> {
  if (!canSpeak || !text) return Promise.resolve()
  speechSynthesis.cancel()
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(forSpeech(text))
    u.lang = LANG
    const v = pickVoice()
    if (v) u.voice = v
    u.rate = 0.95
    // Alguns navegadors no avisen mai del final: plaç màxim segons la llargada.
    const t = setTimeout(resolve, 1500 + text.length * 90)
    const done = () => (clearTimeout(t), resolve())
    u.onend = done
    u.onerror = done
    speechSynthesis.speak(u)
  })
}

export function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel()
}

/* ---------- Escoltar ---------- */

interface RecognitionResultList {
  length: number
  [i: number]: { length: number; [j: number]: { transcript: string } }
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  processLocally?: boolean
  onresult: ((e: { results: RecognitionResultList }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionCtor = (new () => Recognition) & { available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string> }

const Ctor: RecognitionCtor | undefined = typeof window !== 'undefined' ? ((window as unknown as Record<string, RecognitionCtor>).SpeechRecognition ?? (window as unknown as Record<string, RecognitionCtor>).webkitSpeechRecognition) : undefined

export const canListen = !!Ctor

/** Si aquest navegador entén el català dins del dispositiu (Chrome 139+ amb el paquet baixat). */
let local: Promise<boolean> | undefined
export function listensLocally(): Promise<boolean> {
  local ??= (async () => {
    try {
      return (await Ctor?.available?.({ langs: [LANG], processLocally: true })) === 'available'
    } catch {
      return false
    }
  })()
  return local
}

export type ListenError = 'no-mic' | 'no-speech' | 'other'

let current: Recognition | null = null
/** L'últim error del reconeixedor, per poder-lo ensenyar si res funciona. */
export let lastListenError = ''
/** Si el català dins del mòbil ha fallat un cop, ja no s'hi torna (va al servei del navegador). */
let localBroken = false

function once(lang: string, local: boolean, enough?: (alts: string[]) => boolean): Promise<string[]> {
  const r = new Ctor!()
  r.lang = lang
  r.continuous = false
  // També els resultats provisionals: hi ha mòbils que tanquen sense donar-ne cap de final.
  r.interimResults = true
  r.maxAlternatives = 5
  if (local && 'processLocally' in r) r.processLocally = true
  current = r
  return new Promise((resolve, reject) => {
    let heard: string[] = []
    let failed = false
    let early: ReturnType<typeof setTimeout> | undefined
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1]
      const alts = Array.from({ length: res.length }, (_, i) => res[i].transcript).filter((t) => t.trim())
      if (alts.length) heard = alts
      // Ja hi ha una resposta que s'entén: si en 0,7 s no diu res més («set… i mitja»), es tanca el micro.
      clearTimeout(early)
      if (alts.length && enough?.(alts))
        early = setTimeout(() => {
          if (current !== r) return
          current = null
          r.onend = null
          r.abort()
          resolve(heard)
        }, 700)
    }
    r.onerror = (e) => {
      lastListenError = e.error
      if (e.error === 'no-speech' || e.error === 'aborted') return
      failed = true
      if (current === r) current = null
      reject(e.error)
    }
    r.onend = () => {
      clearTimeout(early)
      if (current === r) current = null
      if (!failed) resolve(heard)
    }
    try {
      r.start()
    } catch {
      reject('start')
    }
  })
}

/**
 * Escolta una resposta curta. Resol amb les possibles transcripcions (la més probable primer) o
 * amb [] si no ha sentit res. Si el reconeixement dins del mòbil falla, ho torna a provar amb el
 * servei del navegador, i si el català no hi és, en castellà (els números surten igual en xifres).
 * Amb `enough`, s'atura tan bon punt el que sent ja és una resposta vàlida.
 */
export async function listen(enough?: (alts: string[]) => boolean): Promise<string[]> {
  if (!Ctor) throw 'other' as ListenError
  stopListening()
  lastListenError = ''
  const tries: [string, boolean][] = []
  if (!localBroken && (await listensLocally())) tries.push([LANG, true])
  tries.push([LANG, false], ['es-ES', false])
  for (const [lang, local] of tries) {
    try {
      return await once(lang, local, enough)
    } catch (e) {
      if (e === 'not-allowed' || e === 'service-not-allowed' || e === 'audio-capture') throw 'no-mic' as ListenError
      if (local) localBroken = true
    }
  }
  throw 'other' as ListenError
}

export function stopListening() {
  current?.abort()
  current = null
}
