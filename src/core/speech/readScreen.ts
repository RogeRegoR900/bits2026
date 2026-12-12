/**
 * Què diu la pantalla, en l'ordre en què es llegeix: el full obert si n'hi ha cap, si no el títol de
 * la capçalera i el contingut. Fa servir el mateix que un lector de pantalla (aria-label dels
 * gràfics, opció triada de cada grup) i se salta icones, botons i el que és decoratiu.
 */
export function screenText(): string {
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')
  const roots = dialog ? [dialog] : [document.querySelector<HTMLElement>('[data-read="title"]'), document.querySelector<HTMLElement>('main')]
  const out: string[] = []
  for (const r of roots) if (r) walk(r, out)
  return tidy(out).reduce((acc, t) => (acc ? `${acc}${/[.?!:]$/.test(acc) ? ' ' : '. '}${t}` : t), '')
}

/** Xifra sola: «5», «82 %», «14:09», «15°». */
const bare = (t: string) => /^[−+-]?[\d.,:]+\s*(%|€|°C?|h|min)?$/.test(t)

/**
 * Neteja: fora repeticions seguides i tirallongues de xifres soles (eixos dels gràfics), i cada
 * xifra s'ajunta amb el nom que la segueix («5» + «dies seguits» → «5 dies seguits»).
 */
function tidy(xs: string[]) {
  const out: string[] = []
  for (let i = 0; i < xs.length; i++) {
    const t = xs[i]
    if (!t || t === out.at(-1)) continue
    if (bare(t)) {
      let j = i
      while (j + 1 < xs.length && bare(xs[j + 1])) j++
      if (j > i) {
        i = j // dues o més xifres seguides: són marques d'un eix
        continue
      }
      const next = xs[i + 1]
      if (next && !bare(next) && next.length < 30 && /^\p{Ll}/u.test(next)) {
        out.push(`${t} ${next}`)
        i++
        continue
      }
    }
    out.push(t)
  }
  return out
}

const clean = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim()

function hidden(el: HTMLElement) {
  if (el.getAttribute('aria-hidden') === 'true' || el.hidden) return true
  const cs = getComputedStyle(el)
  return cs.display === 'none' || cs.visibility === 'hidden'
}

function walk(el: HTMLElement, out: string[]) {
  if (hidden(el)) return
  const tag = el.tagName
  const role = el.getAttribute('role')
  if (tag === 'svg' || tag === 'NAV' || tag === 'SCRIPT') return
  // Gràfics i imatges: el seu nom accessible i res de dins.
  if (role === 'img' || tag === 'IMG') {
    const label = clean(el.getAttribute('aria-label') ?? el.getAttribute('alt'))
    if (label) out.push(label)
    return
  }
  // Grups d'opcions: «Estrès: Calma».
  if (role === 'radiogroup' || role === 'tablist') {
    const on = el.querySelector<HTMLElement>('[aria-checked="true"], [aria-selected="true"]')
    if (on) out.push(`${clean(el.getAttribute('aria-label'))}: ${clean(on.getAttribute('aria-label') ?? on.textContent)}`.replace(/^: /, ''))
    return
  }
  // Interruptors: «Contrast alt: activat».
  if (role === 'switch') {
    out.push(`${clean(el.getAttribute('aria-label'))}: ${el.getAttribute('aria-checked') === 'true' ? 'activat' : 'desactivat'}`)
    return
  }
  // Botons i camps són accions, no contingut; només es llegeixen els que descriuen un valor
  // («Bon descans: +1 punts»). Els enllaços sí (targetes que porten a una altra pantalla).
  if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    const label = clean(el.getAttribute('aria-label'))
    if (/:\s*[−+-]?\d/.test(label)) out.push(label)
    return
  }
  // Blocs de text: tot d'una tirada.
  if (/^(H[1-6]|P|LI|OUTPUT|LABEL|TD|TH|FIGCAPTION)$/.test(tag) && !el.querySelector('button, a, [role="img"], [role="radiogroup"]')) {
    const t = clean(el.innerText)
    if (t) out.push(t)
    return
  }
  // La resta: fills en ordre, i el text solt que hi hagi entre mig.
  let loose = ''
  for (const n of el.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) loose += n.textContent
    else if (n instanceof HTMLElement) {
      if (clean(loose)) out.push(clean(loose))
      loose = ''
      walk(n, out)
    } else if (n instanceof SVGElement) continue
  }
  if (clean(loose)) out.push(clean(loose))
}
