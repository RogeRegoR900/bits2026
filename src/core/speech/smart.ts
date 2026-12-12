/**
 * Segona opció per entendre respostes lliures: el model de llenguatge que porta el navegador
 * (Prompt API de Chrome, Gemini Nano). Corre dins del dispositiu: la frase no surt enlloc.
 * Només s'hi recorre quan les regles de parse.ts no entenen la frase, i si el model no hi és o
 * triga massa, es torna undefined i la conversa demana que ho repeteixi.
 */

interface LMSession {
  prompt(input: string, opts?: { responseConstraint?: object; signal?: AbortSignal }): Promise<string>
  destroy(): void
}
interface LMStatic {
  availability(opts?: object): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>
  create(opts?: object): Promise<LMSession>
}

const LM: LMStatic | undefined = typeof window !== 'undefined' ? (window as unknown as { LanguageModel?: LMStatic }).LanguageModel : undefined

const OPTS = { expectedInputs: [{ type: 'text', languages: ['en', 'es'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }

let ready: Promise<boolean> | undefined
/** Si el model ja és al dispositiu (no se'n força la baixada enmig d'una conversa). */
export function hasLocalModel(): Promise<boolean> {
  ready ??= (async () => {
    try {
      return !!LM && (await LM.availability(OPTS)) === 'available'
    } catch {
      return false
    }
  })()
  return ready
}

export type Question = 'fatigue' | 'sleep' | 'stress' | 'minutes'

const TASK: Record<Question, string> = {
  fatigue: 'How tired is the person, from 1 (not tired at all) to 10 (exhausted)? If they say an explicit number, use it.',
  sleep: 'How many hours did the person sleep last night (0 to 14, halves allowed)?',
  stress: 'How stressed is the person: 2 (calm), 5 (normal) or 8 (stressed)?',
  minutes: 'How many minutes of physical activity did the person do today (0 to 180)?',
}

/** Llegeix un número de la resposta lliure (en català). undefined si no ho sap. */
export async function smartParse(q: Question, alts: string[]): Promise<number | undefined> {
  if (!alts.length || !(await hasLocalModel()) || !LM) return undefined
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 5000)
  let s: LMSession | undefined
  try {
    s = await LM.create({ ...OPTS, signal: ctl.signal })
    const out = await s.prompt(
      `${TASK[q]}\nThe answer was spoken in Catalan; these are possible transcriptions, most likely first:\n${alts.map((a) => `- "${a}"`).join('\n')}\nReply with JSON {"value": number} or {"value": null} if it is not clear.`,
      { signal: ctl.signal, responseConstraint: { type: 'object', properties: { value: { type: ['number', 'null'] } }, required: ['value'] } },
    )
    const v = (JSON.parse(out) as { value: number | null }).value
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined
  } catch {
    return undefined
  } finally {
    clearTimeout(t)
    s?.destroy()
  }
}
