/**
 * IA del mòbil (opcional, s'activa a Ajustos): el model de llenguatge que porta el navegador
 * (Prompt API de Chrome, Gemini Nano). Corre dins del dispositiu: el text no surt enlloc.
 *  - Veu: quan les regles de parse.ts no entenen una resposta lliure, en treu el número.
 *  - Lectura: diu la pantalla en poques frases planeres en lloc de llegir-la tota.
 * Si el model no hi és o triga massa, es torna undefined i l'app fa el de sempre.
 */

interface LMSession {
  prompt(input: string, opts?: { responseConstraint?: object; signal?: AbortSignal }): Promise<string>
  destroy(): void
}
interface LMMonitor {
  addEventListener(type: 'downloadprogress', cb: (e: { loaded: number }) => void): void
}
interface LMStatic {
  availability(opts?: object): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>
  create(opts?: object): Promise<LMSession>
}

const LM: LMStatic | undefined = typeof window !== 'undefined' ? (window as unknown as { LanguageModel?: LMStatic }).LanguageModel : undefined

const OPTS = { expectedInputs: [{ type: 'text', languages: ['en', 'es'] }], expectedOutputs: [{ type: 'text', languages: ['es'] }] }

export type ModelState = 'none' | 'download' | 'ready'

/** Si aquest navegador en té (o en pot baixar) un. */
export async function localModelState(): Promise<ModelState> {
  try {
    const a = LM ? await LM.availability(OPTS) : 'unavailable'
    return a === 'available' ? 'ready' : a === 'unavailable' ? 'none' : 'download'
  } catch {
    return 'none'
  }
}

/** S'ha de cridar des d'un toc: si cal, baixa el model (avisa del progrés de 0 a 1). */
export async function enableLocalModel(onProgress: (p: number) => void): Promise<boolean> {
  if (!LM) return false
  try {
    const s = await LM.create({ ...OPTS, monitor: (m: LMMonitor) => m.addEventListener('downloadprogress', (e) => onProgress(e.loaded)) })
    s.destroy()
    return true
  } catch {
    return false
  }
}

async function ask(prompt: string, ms: number, schema?: object, signal?: AbortSignal): Promise<string | undefined> {
  if (!LM || (await localModelState()) !== 'ready') return undefined
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), ms)
  signal?.addEventListener('abort', () => ctl.abort())
  let s: LMSession | undefined
  try {
    s = await LM.create({ ...OPTS, signal: ctl.signal })
    return await s.prompt(prompt, { signal: ctl.signal, responseConstraint: schema })
  } catch {
    return undefined
  } finally {
    clearTimeout(t)
    s?.destroy()
  }
}

export type Question = 'fatigue' | 'sleep' | 'stress' | 'minutes'

const TASK: Record<Question, string> = {
  fatigue: 'How tired is the person, from 1 (not tired at all) to 10 (exhausted)? If they say an explicit number, use it.',
  sleep: 'How many hours did the person sleep last night (0 to 14, halves allowed)?',
  stress: 'How stressed is the person: 2 (calm), 5 (normal) or 8 (stressed)?',
  minutes: 'How many minutes of physical activity did the person do today (0 to 180)?',
}

/** Llegeix un número d'una resposta lliure dita en català. */
export async function smartParse(q: Question, alts: string[]): Promise<number | undefined> {
  if (!alts.length) return undefined
  const out = await ask(
    `${TASK[q]}\nThe answer was spoken in Catalan; these are possible transcriptions, most likely first:\n${alts.map((a) => `- "${a}"`).join('\n')}\nReply with JSON {"value": number} or {"value": null} if it is not clear.`,
    5000,
    { type: 'object', properties: { value: { type: ['number', 'null'] } }, required: ['value'] },
  )
  try {
    const v = out && (JSON.parse(out) as { value: number | null }).value
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined
  } catch {
    return undefined
  }
}

/** La pantalla dita en poques frases planeres, en català. undefined si no surt bé. */
export async function smartRead(text: string, signal?: AbortSignal): Promise<string | undefined> {
  if (text.length < 120) return undefined // curt: es llegeix tal qual
  const out = await ask(
    `This is the text of a screen in a health app for people with multiple sclerosis. Explain it to be read aloud, in Catalan (not Spanish), in at most 5 short, simple sentences. Keep the important numbers exactly. No lists, no symbols, no markdown, no greetings.\n\n${text.slice(0, 4000)}`,
    10000,
    undefined,
    signal,
  )
  const t = out?.replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' ').trim()
  return t && t.length > 20 ? t : undefined
}
