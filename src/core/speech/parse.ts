/**
 * Entendre respostes curtes dites en català: números («set i mitja», «7,5»), quantitats («molta»,
 * «gens») i sí o no. Rep totes les transcripcions possibles i es queda amb la primera que s'entén.
 */

const WORDS: Record<string, number> = {
  zero: 0, cap: 0, gens: 0, res: 0,
  u: 1, un: 1, una: 1, dos: 2, dues: 2, tres: 3, quatre: 4, cinc: 5, sis: 6, set: 7, vuit: 8, nou: 9, deu: 10,
  onze: 11, dotze: 12, tretze: 13, catorze: 14, quinze: 15, setze: 16, vint: 20, trenta: 30, quaranta: 40,
  cinquanta: 50, seixanta: 60, setanta: 70, vuitanta: 80, noranta: 90,
}

export const normalize = (t: string) =>
  t
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/[!?¿¡;:]|[.,](?!\d)/g, ' ')
    .replace(/-i-/g, ' i ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Si la frase conté alguna d'aquestes paraules o expressions senceres (funciona amb accents, a diferència de \b). */
const has = (t: string, ...phrases: string[]) => phrases.some((p) => ` ${t} `.includes(` ${p} `))
const starts = (t: string, ...phrases: string[]) => phrases.some((p) => `${t} `.startsWith(`${p} `))

/** Primer número de la frase, amb «i mitja» / «,5». «mitja hora» = 0,5; «una hora i mitja» = 1,5. */
export function parseNumber(text: string): number | undefined {
  const t = normalize(text)
  if (starts(t, 'mitja hora')) return 0.5
  const digits = t.match(/(\d+)(?:[,.](\d))?/)
  let n: number | undefined
  if (digits) n = Number(digits[1]) + (digits[2] ? Number(digits[2]) / 10 : 0)
  else {
    // «un/una» sovint és article («una mica», «un deu»): només compta si no hi ha cap altre número.
    const ws = t.split(' ')
    let article: number | undefined
    for (let i = 0; i < ws.length; i++) {
      if (!(ws[i] in WORDS)) continue
      if (ws[i] === 'un' || ws[i] === 'una') {
        if (ws[i + 1] !== 'mica' && ws[i + 1] !== 'poc') article ??= 1
        continue
      }
      n = WORDS[ws[i]]
      // «vint i cinc», «trenta i cinc»
      if (n >= 20 && ws[i + 1] === 'i' && ws[i + 2] in WORDS && WORDS[ws[i + 2]] < 10) n += WORDS[ws[i + 2]]
      break
    }
    n ??= article
  }
  if (n === undefined) return undefined
  if (has(t, 'i mitja') && n % 1 === 0) n += 0.5
  return n
}

/** Minuts: accepta «mitja hora», «una hora», «hora i mitja» i números. */
export function parseMinutes(text: string): number | undefined {
  const t = normalize(text)
  if (has(t, 'gens', 'res', 'cap', 'zero', 'no m he mogut')) return 0
  if (starts(t, 'hora i mitja', 'una hora i mitja')) return 90
  if (has(t, 'mitja hora')) return 30
  if (has(t, 'un quart', 'quart d hora')) return 15
  const n = parseNumber(t)
  if (n === undefined) return has(t, 'hora') ? 60 : undefined
  return has(t, 'hora', 'hores') ? n * 60 : n
}

/** Estrès en tres graons (2 calma, 5 normal, 8 molt). També accepta un número del 0 al 10. */
export function parseStress(text: string): 2 | 5 | 8 | undefined {
  const t = normalize(text)
  if (has(t, 'molt', 'molta', 'moltíssim', 'estrès', 'estressat', 'bastant', 'força', 'alt', 'estressada', 'fatal', 'nerviós', 'nerviosa', 'trist', 'trista', 'baix', 'desanimat', 'desanimada')) return 8
  if (has(t, 'calma', 'tranquil', 'tranquil·la', 'tranquila', 'relaxat', 'relaxada', 'gens', 'poc', 'poca', 'bé')) return 2
  if (has(t, 'normal', 'regular', 'una mica', 'mig', 'mitjà', 'com sempre')) return 5
  const n = parseNumber(t)
  if (n === undefined || n > 10) return undefined
  return n <= 3 ? 2 : n <= 6 ? 5 : 8
}

/** Fatiga de l’1 al 10. Si diu un número, mana el número («molt cansat, un 10» → 10); si no, les paraules. */
export function parseFatigue(text: string): number | undefined {
  const t = normalize(text)
  const n = parseNumber(t)
  if (n !== undefined && n >= 1 && n <= 10) return Math.round(n)
  const tired = has(t, 'cansat', 'cansada', 'cansament', 'fatiga', 'fatigat', 'fatigada', 'esgotat', 'esgotada', 'sense energia', 'sense forces')
  if (has(t, 'no puc més', 'no puc mes', 'fatal', 'destrossat', 'destrossada', 'rebentat', 'rebentada', 'mort', 'morta', 'extrem', 'extrema', 'moltíssim', 'moltíssima', 'molt molt')) return 9
  if (has(t, 'esgotat', 'esgotada')) return 8
  if (has(t, 'gens', 'cap', 'res', 'genial', 'perfecte', 'perfecta', 'descansat', 'descansada', 'amb energia', 'molt bé')) return 1
  if (has(t, 'una mica', 'un poc', 'poc', 'poca', 'bé')) return tired || !has(t, 'bé') ? 3 : 2
  if (has(t, 'normal', 'regular', 'mitjana', 'mig', 'així així')) return 5
  if (has(t, 'molt', 'molta', 'bastant', 'força')) return tired || has(t, 'molta') ? 8 : 7
  if (tired) return 6
  return n === 0 ? 1 : undefined
}

/** «Sí, desa-ho» / «no». undefined si no és clar. */
export function parseYesNo(text: string): boolean | undefined {
  const t = normalize(text)
  if (starts(t, 'no', 'espera', 'encara no', 'canvia')) return false
  if (has(t, 'sí', 'si', 'vale', 'val', 'd acord', 'desa', 'desa ho', 'guarda', 'endavant', 'correcte', 'perfecte', 'ok', 'okay')) return true
  return undefined
}

/** «Igual», «el mateix», «passa»: deixa el valor que ja hi ha. */
export const isKeep = (text: string) => has(normalize(text), 'igual', 'el mateix', 'la mateixa', 'passa', 'següent', 'seguent', 'correcte', 'així', 'aixi', 'sí', 'si', 'vale', 'd acord')

/** La primera transcripció que el parser entén. */
export function firstParsed<T>(alts: string[], parse: (t: string) => T | undefined): T | undefined {
  for (const a of alts) {
    const v = parse(a)
    if (v !== undefined) return v
  }
  return undefined
}
