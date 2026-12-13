import type { WeatherHour } from '../../core/db'
import { factorByKey, WEATHER_FACTORS, type FactorKey } from '../../core/catalog'
import { bandOf, contributionsAt, energyCurve, PERSONAL_PEAK, type HourEnergy, type OpenWeights } from '../../core/predictor'
import type { Factor as ModelFactor, FeatureKey, Prediction } from '../../core/predictor/types'

/**
 * Traducció del model a la pantalla Pronòstic: quin factor del catàleg és cada variable,
 * en quin estat està (semàfor), a quina hora actua i com s'explica amb paraules senzilles.
 * Textos genèrics (docs/disseny.md): diem QUAN estaràs millor, no QUÈ has de fer.
 */

export type Status = 'ok' | 'warn' | 'risk'

export const STATUS: Record<Status, { bg: string; fg: string; ring: string; card: string; say: string }> = {
  ok: { bg: 'var(--color-good-soft)', fg: 'var(--color-good)', ring: 'var(--color-good)', card: 'var(--color-good-card)', say: 't’ajuda' },
  warn: { bg: 'var(--color-warn-soft)', fg: 'var(--color-warn)', ring: 'var(--color-warn-ring)', card: 'var(--color-warn-card)', say: 'vigila' },
  risk: { bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)', ring: 'var(--color-danger)', card: 'var(--color-danger-card)', say: 'Atenció!' },
}

export const statusOf = (impact: number): Status => (impact >= 0.35 ? 'risk' : impact >= 0.1 ? 'warn' : 'ok')

// «-0» no existeix: un -0,3 arrodonit és 0.
const fmt = (n: number, d = 0) => (Number(n.toFixed(d)) || 0).toFixed(d).replace('.', ',').replace('-', '−')

export interface ShownFactor {
  key: FactorKey
  label: string
  status: Status
  /** Hora del dia on es pinta la icona sobre la corba. */
  hour: number
  why: string
  todo: string
  /** Diagnòstic en poques paraules, amb el valor («Mínima de 2 °C»): cap en una línia del mòbil. */
  short?: string
  /** Què fer, en poques paraules («Abriga't per capes»). */
  fix?: string
}

/** Diagnòstic curt de cada variable: en contra i a favor. */
const SHORT: Record<FeatureKey, (v: number, bad: boolean) => string> = {
  tempMax: (v, bad) => (bad ? `Calor: ${fmt(v)} °C` : `Màxima de ${fmt(v)} °C`),
  coldMin: (v, bad) => (bad ? `Fred: mínima de ${fmt(12 - v)} °C` : 'Temps suau'),
  firstCold: (v, bad) => (bad ? `${fmt(v)} °C més fred que fa dies` : 'Temps de temporada'),
  tempDelta24h: (v, bad) => (bad ? `Canvi de ${fmt(v)} °C des d’ahir` : 'Temps estable'),
  humidity: (v, bad) => (bad ? `Humitat del ${fmt(v)} %` : 'Aire lleuger'),
  pressureDrop24h: (_v, bad) => (bad ? 'Baixa la pressió' : 'Pressió estable'),
  sleepHours: (v, bad) => (bad ? `Només ${fmt(v, 1)} h de son` : `${fmt(v, 1)} h de son`),
  stress: (_v, bad) => (bad ? 'Estrès o ànim baix' : 'Dies tranquils'),
  activity: (_v, bad) => (bad ? 'Poc moviment' : 'Moviment regular'),
  fatigue3d: (_v, bad) => (bad ? 'Fatiga acumulada' : 'Poca fatiga els últims dies'),
  daysSinceRelapse: (v, bad) => (bad ? `Brot fa ${fmt(v)} dies` : 'Fa temps del darrer brot'),
  restingHrDelta: (v, bad) => (bad ? `Pols +${fmt(v)} sobre l’habitual` : 'Pols com sempre'),
  fever: () => 'Febre o infecció',
}

/** Què fer, curt, quan el factor pesa. */
const FIX: Record<FeatureKey, string> = {
  tempMax: 'Busca llocs frescos',
  coldMin: 'Abriga’t per capes',
  firstCold: 'Treu la roba d’hivern',
  tempDelta24h: 'Porta roba per capes',
  humidity: 'Busca llocs ventilats',
  pressureDrop24h: 'Planifica un dia tranquil',
  sleepHours: 'Migdiada curta abans de les 15 h',
  stress: 'Mou una cosa de l’agenda',
  activity: 'Camina una estona curta',
  fatigue3d: 'Reserva estones de descans',
  daysSinceRelapse: 'Segueix el pla de l’equip clínic',
  restingHrDelta: 'Redueix l’esforç avui',
  fever: 'Si no baixa, consulta',
}

/** Hora del valor màxim (o mínim) d'una variable horària, dins de les hores de dia. */
function peakHour(hours: WeatherHour[], pick: (h: WeatherHour) => number, fallback: number, lowest = false) {
  const day = hours.filter((h) => {
    const x = Number(h.hour.slice(11, 13))
    return x >= 8 && x <= 21
  })
  if (!day.length) return fallback
  const best = day.reduce((a, b) => ((lowest ? pick(b) < pick(a) : pick(b) > pick(a)) ? b : a))
  return Number(best.hour.slice(11, 13))
}

/**
 * Etiqueta segons el sentit: si el factor et pesa, el nom del catàleg («Fred»); si t'ajuda, l'estat
 * favorable («Sense fred»). Així «+3» mai acompanya una cosa que sona dolenta.
 */
const GOOD_LABEL: Record<FeatureKey, string> = {
  tempMax: 'Bona temperatura',
  coldMin: 'Temps suau',
  firstCold: 'Temps de temporada',
  tempDelta24h: 'Temps estable',
  humidity: 'Aire lleuger',
  pressureDrop24h: 'Pressió estable',
  sleepHours: 'Bon descans',
  stress: 'Calma i bon ànim',
  activity: 'Moviment',
  fatigue3d: 'Energia recuperada',
  daysSinceRelapse: 'Estabilitat',
  restingHrDelta: 'Pols en calma',
  fever: 'Sense febre',
}
const BAD_LABEL: Partial<Record<FeatureKey, string>> = {
  sleepHours: 'Poc son',
  humidity: 'Molta humitat',
  activity: 'Poca activitat',
  restingHrDelta: 'Pols alt',
}

/**
 * `impact` permet explicar el factor amb l'impacte d'una hora concreta (log-odds, positiu = et pesa);
 * per defecte, el del dia. Qualsevol impacte en contra és com a mínim «vigila».
 */
export function explainFactor(f: ModelFactor, hours: WeatherHour[], best: string, impact = f.impact): ShownFactor {
  const status: Status = impact <= 0 ? 'ok' : statusOf(impact) === 'ok' ? 'warn' : statusOf(impact)
  const bad = status !== 'ok'
  const v = f.value
  const shown = (key: FactorKey, hour: number, why: string, goodTodo = `Aprofita el millor moment del dia: ${best}.`) => ({
    key,
    label: bad ? (BAD_LABEL[f.key] ?? factorByKey[key].label) : GOOD_LABEL[f.key],
    status,
    hour,
    why,
    todo: bad ? factorByKey[key].tip : goodTodo,
    short: SHORT[f.key](v, bad),
    fix: bad ? FIX[f.key] : `Millor moment: ${best}`,
  })
  const map: Record<FeatureKey, () => ShownFactor> = {
    tempMax: () =>
      shown('heat', peakHour(hours, (h) => h.temp, 15), bad ? `Arribarà a ${fmt(v)} °C. La calor pot fer que els símptomes empitjorin una estona.` : `Farà ${fmt(v)} °C com a màxim. No farà prou calor per afectar-te.`),
    coldMin: () =>
      shown('cold', peakHour(hours, (h) => h.temp, 8, true), bad ? `La mínima baixarà fins a ${fmt(12 - v)} °C. El fred pot fer més rígids els músculs.` : 'No farà prou fred per afectar-te.'),
    firstCold: () =>
      shown('firstCold', 9, bad ? `Farà ${fmt(v)} °C menys que les dues últimes setmanes. Els primers freds poden cansar més.` : 'La temperatura és semblant a la de les últimes setmanes.'),
    tempDelta24h: () =>
      shown('tempChange', 17, bad ? `La temperatura canviarà uns ${fmt(v)} °C respecte d’ahir. Els canvis bruscos de temperatura poden augmentar el cansament.` : 'La temperatura serà semblant a la d’ahir.'),
    humidity: () => shown('humidity', peakHour(hours, (h) => h.humidity, 20), bad ? `Hi haurà molta humitat (${fmt(v)} %).` : 'L’aire no serà gaire humit.'),
    pressureDrop24h: () => shown('pressure', 12, bad ? 'La pressió de l’aire baixarà. A algunes persones les fa sentir més cansades.' : 'La pressió de l’aire serà estable.'),
    sleepHours: () =>
      shown('sleep', PERSONAL_PEAK.sleepHours!, bad ? `Has dormit ${fmt(v, 1)} h, menys de les habituals. Quan dormim poc, l’energia baixa abans.` : `Has dormit ${fmt(v, 1)} h. Descansar bé t’ajuda a tenir energia.`, 'Mantén l’hora d’anar a dormir.'),
    stress: () => shown('stress', PERSONAL_PEAK.stress!, bad ? 'L’estrès o l’ànim baix dels últims dies pesen. Fan que el cos es recuperi més a poc a poc.' : 'Els últims dies han estat tranquils i de bon ànim.'),
    activity: () =>
      shown('activity', PERSONAL_PEAK.activity!, bad ? 'Els últims dies t’has mogut menys del que és habitual per a tu. Moure’s una mica cada dia ajuda a mantenir l’energia.' : 'Els últims dies t’has mogut de manera regular. Això ajuda a mantenir l’energia.', 'Reparteix l’activitat en estones curtes.'),
    fatigue3d: () => shown('accumulatedFatigue', PERSONAL_PEAK.fatigue3d!, bad ? 'Els últims tres dies has tingut força fatiga. El cansament s’acumula.' : 'Els últims dies has tingut poca fatiga.'),
    daysSinceRelapse: () => shown('recentRelapse', PERSONAL_PEAK.daysSinceRelapse!, bad ? `Fa ${fmt(v)} dies del darrer brot. Els dies després d’un brot poden ser més fluixos.` : 'Fa temps del darrer brot.'),
    restingHrDelta: () =>
      shown('heartRate', PERSONAL_PEAK.restingHrDelta!, bad ? `El pols en repòs està ${fmt(v)} batecs per sobre del teu habitual. El cos va més carregat.` : 'El pols en repòs està com sempre.'),
    fever: () => shown('fever', 12, 'Has anotat febre o una infecció. Quan puja la temperatura del cos, els símptomes poden empitjorar una estona. Si no baixa, consulta.'),
  }
  return map[f.key]()
}

/** Els tres factors que més pesen (en contra o a favor). */
export function topFactors(p: Prediction, hours: WeatherHour[], best: string) {
  return [...p.factors]
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    .slice(0, 3)
    .map((f) => explainFactor(f, hours, best))
}

/**
 * Factors del gràfic: els 3 personals que més pesen (l'estat del dia) i tots els del clima que pesen de debò
 * (p. ex. «Molta humitat»), que van en blau al costat de la línia de temperatura. Del que més pesa al que menys.
 */
export function chartFactors(p: Prediction, hours: WeatherHour[], best: string) {
  const sorted = [...p.factors].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
  const isWeather = (f: (typeof sorted)[number]) => WEATHER_FACTORS.has(explainFactor(f, hours, best).key)
  const personal = sorted.filter((f) => !isWeather(f)).slice(0, 3)
  const weather = sorted.filter((f) => isWeather(f) && Math.abs(f.impact) >= 0.1).slice(0, 4)
  return sorted.filter((f) => personal.includes(f) || weather.includes(f)).map((f) => explainFactor(f, hours, best))
}

const hh = (h: number) => `${h % 24}`

/** Franja de màxima energia (hores a ≤ 0,08 del màxim, només entre les 7 i les 22 h). */
export function bestWindow(curve: HourEnergy[]) {
  const day = curve.filter((c) => c.hour >= 7 && c.hour <= 22)
  const max = Math.max(...day.map((c) => c.energy))
  const top = day.filter((c) => c.energy >= max - 0.08)
  // la franja contínua que conté el màxim
  const peak = top.find((c) => c.energy === max) ?? top[0]
  let a = peak.hour
  let b = peak.hour
  while (top.some((c) => c.hour === a - 1)) a--
  while (top.some((c) => c.hour === b + 1)) b++
  return { from: a, to: b + 1, label: `${hh(a)} – ${hh(b + 1)} h` }
}

export function tip(risk: number, win: { from: number; to: number }) {
  const when = win.from <= 9 ? `abans de les ${hh(win.to)} h` : `entre les ${hh(win.from)} i les ${hh(win.to)} h`
  if (risk < 0.3) return `Bon dia per a les activitats que demanen més energia, sobretot ${when}.`
  return `Fes les activitats que costen més esforç ${when}.`
}

const clamp = (x: number) => Math.max(0.12, Math.min(0.88, x))

/** "Et convé": on et convé estar avui en tres escales (0 = esquerra, 1 = dreta). */
export function suitability(p: Prediction) {
  const val = (k: FeatureKey) => p.factors.find((f) => f.key === k)?.value
  const tempMax = val('tempMax') ?? 20
  const stress = val('stress') ?? 4
  return [
    { left: 'Fred', right: 'Calor', pos: clamp(0.5 + (18 - tempMax) / 28), say: tempMax >= 22 ? 'busca llocs frescos' : tempMax <= 14 ? 'mantén-te calent' : 'temperatura agradable' },
    { left: 'Estrès', right: 'Calma', pos: clamp(0.45 + stress / 16), say: 'busca la calma' },
    { left: 'Activitat', right: 'Repòs', pos: clamp(0.25 + p.risk * 0.6), say: p.risk >= 0.5 ? 'més repòs que activitat' : 'equilibri entre activitat i repòs' },
  ]
}

/** Abreviatures catalanes dels dies, com al prototip. */
export const WEEKDAY = ['Dg', 'Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds']
export const WEEKDAY_LONG = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte']
export const dayOf = (date: string) => new Date(date + 'T12:00')

const MONTHS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre']
/** "de desembre", però "d’abril", "d’agost", "d’octubre". */
const ofMonth = (m: number) => (/^[aeiou]/.test(MONTHS[m]) ? `d’${MONTHS[m]}` : `de ${MONTHS[m]}`)

/** "Dijous, 11 de desembre" */
export function longDate(date: string) {
  const d = dayOf(date)
  return `${WEEKDAY_LONG[d.getDay()]}, ${d.getDate()} ${ofMonth(d.getMonth())}`
}

/** "11 – 17 de desembre", o "28 de novembre – 4 de desembre" si canvia de mes. */
export function dateRange(from: string, to: string) {
  const a = dayOf(from)
  const b = dayOf(to)
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${ofMonth(b.getMonth())}`
  return `${a.getDate()} ${ofMonth(a.getMonth())} – ${b.getDate()} ${ofMonth(b.getMonth())}`
}

/** Punts en contra a partir dels quals un factor surt a «Vigila» encara que el dia sigui bo. */
export const WATCH_FROM = 5

/** La causa, dins del títol: «Dia fluix pel poc son». */
const BECAUSE: Partial<Record<FactorKey, string>> = {
  heat: 'per la calor',
  cold: 'pel fred',
  firstCold: 'pels primers freds',
  tempChange: 'pel canvi de temps',
  humidity: 'per la humitat',
  pressure: 'per la pressió',
  sleep: 'pel poc son',
  stress: 'per l’estrès',
  activity: 'pel poc moviment',
  accumulatedFatigue: 'pel cansament',
  recentRelapse: 'pel brot recent',
  heartRate: 'pel pols alt',
  fever: 'per la febre',
}
/** En un dia bo, el que cal vigilar: «Bon dia, però vigila el fred». */
const BUT: Partial<Record<FactorKey, string>> = {
  heat: 'vigila la calor',
  cold: 'vigila el fred',
  firstCold: 'vigila els primers freds',
  tempChange: 'vigila el canvi de temps',
  humidity: 'vigila la humitat',
  pressure: 'vigila la pressió',
  sleep: 'vigila el son',
  stress: 'vigila l’estrès',
  activity: 'mou-te una mica',
  accumulatedFatigue: 'vigila el cansament',
  recentRelapse: 'amb un brot recent',
  heartRate: 'vigila el pols',
  fever: 'vigila la febre',
}
/** En un dia bo, el que ajuda: «Bon dia: bon descans». */
const THANKS: Partial<Record<FactorKey, string>> = {
  sleep: 'bon descans',
  stress: 'dies tranquils',
  activity: 'et mous sovint',
  accumulatedFatigue: 'poc cansament',
}

type Pointed = { f: ShownFactor; points: number }
/** El factor que més pesa en contra i el que més ajuda. */
const extremes = (shown: Pointed[]) => {
  const s = [...shown].filter((x) => Math.abs(x.points) >= 1).sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
  return { against: s.find((x) => x.points < 0), helps: s.find((x) => x.points > 0) }
}

/** Els tres moments del dia que compara el títol, i l'hora del mig, d'on surt la causa. */
const PARTS = [
  { key: 'am', from: 8, to: 12, mid: 10 },
  { key: 'pm', from: 13, to: 19, mid: 16 },
  { key: 'eve', from: 20, to: 23, mid: 21 },
] as const
const LEVEL = { bad: 0, warn: 1, good: 2 } as const

/**
 * Títol del dia, vàlid a qualsevol hora: parla dels moments del dia, no d'ara. Si el matí, la tarda i el vespre
 * no són del mateix color, diu quin és el fluix i quin el bo («Bon matí, vigila a la tarda per l’estrès»); si ho són,
 * com serà tot el dia i per què. `factorsAt`: factors amb els punts d'una hora o, sense hora, del dia.
 */
export function dayTitle(curve: HourEnergy[], factorsAt: (hour?: number) => Pointed[]) {
  const means = PARTS.map(({ from, to }) => {
    const cs = curve.filter((c) => c.hour >= from && c.hour <= to)
    return Math.round((cs.reduce((a, c) => a + c.energy, 0) / Math.max(1, cs.length)) * 100)
  })
  const bands = means.map(bandOf)
  const worst = Math.min(...means)
  const low = bands.reduce((a, b) => (LEVEL[b] < LEVEL[a] ? b : a))
  const top = bands.reduce((a, b) => (LEVEL[b] > LEVEL[a] ? b : a))
  if (low === top) {
    const { against, helps } = extremes(factorsAt())
    if (low !== 'good') return [low === 'warn' ? 'Dia fluix' : 'Dia difícil', against && BECAUSE[against.f.key]].filter(Boolean).join(' ')
    const but = against && -against.points >= WATCH_FROM && BUT[against.f.key]
    if (but) return `Bon dia, però ${but}`
    return helps && THANKS[helps.f.key] ? `Bon dia: ${THANKS[helps.f.key]}` : 'Bon dia'
  }
  // Els moments fluixos (a 5 punts o menys del pitjor), i la causa a l'hora del mig del primer.
  const lows = PARTS.filter((_, i) => bands[i] === low && means[i] - worst <= 5)
  const cause = extremes(factorsAt(lows[0].mid)).against
  const why = cause && BECAUSE[cause.f.key] ? ` ${BECAUSE[cause.f.key]}` : ''
  const hard = low === 'bad'
  switch (lows.map((p) => p.key).join('+')) {
    case 'am':
      return `Matí ${hard ? 'difícil' : 'fluix'}${why}, millor a la tarda`
    case 'pm':
      return bands[0] === 'good' ? `Bon matí, vigila a la tarda${why}` : `Tarda ${hard ? 'difícil' : 'fluixa'}${why}, millor al ${LEVEL[bands[0]] >= LEVEL[bands[2]] ? 'matí' : 'vespre'}`
    case 'eve':
      return `${top === 'good' && bands[0] === 'good' && bands[1] === 'good' ? 'Bon dia, vigila al vespre' : 'Vigila al vespre'}${why}`
    case 'am+pm':
      return `Dia ${hard ? 'difícil' : 'fluix'}${why}, millor al vespre`
    case 'pm+eve':
      return bands[0] === 'good' ? `Bon matí, vigila a partir del migdia${why}` : `Tarda i vespre difícils${why}, millor al matí`
    default:
      return `Millor a la tarda, vigila matí i vespre${why}`
  }
}

/**
 * L'estat del dia, curt per al mòbil: el títol (`dayTitle`), el color segons el número,
 * el diagnòstic del factor que més ho explica i què fer. `more`: la resta de factors que compten, per al detall.
 * `shown`: factors amb els punts del dia sencer.
 */
export function stateText(title: string, score: number, shown: { f: ShownFactor; points: number }[]) {
  const band = bandOf(score)
  const sorted = [...shown].filter((s) => Math.abs(s.points) >= 1).sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
  const against = sorted.find((s) => s.points < 0)
  const helps = sorted.find((s) => s.points > 0)
  // Si el dia és bo, l'explica el que ajuda; si costa, el que pesa.
  const lead = band === 'good' ? helps ?? against : against ?? helps
  // Un dia bo amb un factor que treu WATCH_FROM punts o més: té fila pròpia, a més de sortir al detall amb els seus punts.
  const watch = lead !== against && against && -against.points >= WATCH_FROM ? against : undefined
  return {
    band,
    title,
    short: lead?.f.short ?? 'Un dia com els teus habituals',
    fix: lead?.f.fix,
    lead: lead?.f,
    watch: watch?.f,
    more: sorted.filter((s) => s !== lead).slice(0, 4),
  }
}

/** El millor moment, sense les hores de l'avís (si s'hi encavalquen, el tros més llarg; d'1 h com a mínim). */
export function bestOutside(win: { from: number; to: number }, alert?: { from: number; to: number }) {
  const parts = alert && win.from < alert.to && alert.from < win.to ? [{ from: win.from, to: alert.from }, { from: alert.to, to: win.to }] : [win]
  const best = parts.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a))
  return best.to - best.from >= 1 ? { ...best, label: `${best.from} – ${best.to} h` } : undefined
}

export const MORNING = 12
export const NOON = 15
export const EVENING = 20
/** Hores abans de l'avís en què el consell passa a ser «avança feina». */
export const ALERT_LEAD = 3

const partOfDay = (now: number) => (now < MORNING ? 'Matí' : now < NOON ? 'Migdia' : now < EVENING ? 'Tarda' : 'Vespre')

/**
 * Consell segons l'hora d'avui. El diagnòstic és de tot el dia, però el que convé fer depèn
 * del que encara ha d'arribar: la primera regla que es compleix guanya (ordre de la guia «?»).
 */
export function momentTip(now: number, best?: { from: number; to: number }, alert?: { from: number; to: number }) {
  if (now >= EVENING) return { label: partOfDay(now), text: 'Baixa el ritme i prepara’t per dormir bé: demà ho notaràs.' }
  if (best && now >= best.from && now < best.to) return { label: 'Ara', text: `És el teu millor moment, fins a les ${hh(best.to)} h: fes ara el que costa més.` }
  if (alert && now >= alert.from - ALERT_LEAD && now < alert.from) return { label: partOfDay(now), text: `Avança el que costa més abans de les ${hh(alert.from)} h i després baixa el ritme.` }
  if (best && now < best.from) return { label: partOfDay(now), text: `Ves amb calma i guarda forces per a les ${hh(best.from)} h.` }
  if (best && now >= best.to) return { label: partOfDay(now), text: 'El millor moment ja ha passat: la resta del dia, a poc a poc.' }
  return undefined
}

/** El consell del factor, ajustat a l'hora: una migdiada a les 18 h ja no toca. */
export function fixAt(f: ShownFactor | undefined, fix: string | undefined, now?: number) {
  if (!f || !fix || now === undefined) return fix
  if (f.key === 'sleep' && now >= NOON) return 'Avui, ves a dormir d’hora'
  if (f.key === 'activity' && now >= EVENING) return 'Demà, camina una estona curta'
  if (f.key === 'stress' && now >= EVENING) return 'Desconnecta una estona abans de dormir'
  return fix
}

export interface CardRow {
  label: string
  text: string
  tone?: 'warn' | 'good'
}

/**
 * La targeta del dia en files: per què, compte, millor, què fer i el consell de l'hora (aquest, només avui).
 * `text` és el `stateText` del dia sencer (mitjana de la corba i factors sense hora).
 */
export function dayCard(text: ReturnType<typeof stateText>, alert?: { from: number; to: number; chance: number }, best?: { from: number; to: number; label: string }, now?: number) {
  const against = text.watch ?? (text.lead && text.lead.status !== 'ok' ? text.lead : undefined)
  // El millor moment ja té la seva fila: el consell és el del factor que pesa o, si hi ha avís, deixar marge.
  const own = text.watch?.fix ?? (text.fix?.startsWith('Millor moment') ? undefined : text.fix)
  const fix = fixAt(against, own ?? (alert ? (against?.fix ?? 'Deixa marge a l’agenda') : undefined), now)
  const moment = now !== undefined ? momentTip(now, best, alert) : undefined
  const bestGone = !!best && now !== undefined && now >= best.to
  const rows: CardRow[] = [{ label: 'Per què', text: text.short }]
  if (text.watch?.short) rows.push({ label: 'Vigila', tone: 'warn', text: text.watch.short })
  if (alert) rows.push({ label: 'Compte', tone: 'warn', text: `${alert.from}–${alert.to} h, possible episodi (${Math.round(alert.chance * 100)} %)` })
  if (best) rows.push({ label: 'Millor', tone: bestGone ? undefined : 'good', text: best.label + (bestGone ? ' (ja ha passat)' : '') })
  if (fix) rows.push({ label: 'Què fer', text: fix })
  if (moment) rows.push(moment)
  return rows
}

export interface BestReason {
  key: FactorKey | 'rhythm'
  text: string
  /** Punts que suma en aquelles hores. Sense punts: pesa, però menys que a la resta del dia. */
  points?: number
}

/** Punts de diferència amb la mitjana del dia a partir dels quals un motiu es diu. */
const REASON_FROM = 2

/** El que pesa el dia, quan al millor moment es nota menys. `at`: el temps d'aquella hora. */
const EASES: Partial<Record<FeatureKey, (at?: WeatherHour) => string>> = {
  tempMax: (at) => (at ? `Menys calor: ${fmt(at.temp)} °C` : 'Menys calor'),
  coldMin: (at) => (at ? `Menys fred: ${fmt(at.temp)} °C` : 'Menys fred'),
  humidity: (at) => (at ? `Aire menys humit: ${fmt(at.humidity)} %` : 'Aire menys humit'),
  sleepHours: () => 'El poc son s’hi nota menys',
  stress: () => 'L’estrès s’hi nota menys',
  fatigue3d: () => 'El cansament acumulat s’hi nota menys',
  activity: () => 'La poca activitat s’hi nota menys',
  restingHrDelta: () => 'El pols alt s’hi nota menys',
}

/**
 * Per què és el millor moment, al mig de la franja: el que hi ajuda (amb els punts), el que pesa el dia però
 * en aquelles hores menys, i el ritme de la fatiga si hi és favorable. Surt dels mateixos punts que «Què m'afecta».
 */
export function bestReasons(p: Prediction, w: OpenWeights, hours: WeatherHour[], best: { from: number; to: number; label: string }): BestReason[] {
  const mid = (best.from + best.to) / 2
  const hourOf = (h: number) => hours.find((x) => Number(x.hour.slice(11, 13)) === Math.round(h) % 24)
  const here = contributionsAt(p, w, hourOf(mid))
  const day = Array.from({ length: 13 }, (_, i) => hourOf(9 + i)).filter((x) => x !== undefined).map((x) => contributionsAt(p, w, x))
  const helps: (BestReason & { rank: number })[] = []
  const eases: (BestReason & { rank: number })[] = []
  for (const c of here) {
    const f = explainFactor(p.factors.find((x) => x.key === c.key)!, hours, best.label, c.impact)
    const mean = day.length ? day.reduce((s, d) => s + d.find((x) => x.key === c.key)!.points, 0) / day.length : c.points
    if (c.points >= 1) helps.push({ key: f.key, text: f.short ?? f.label, points: c.points, rank: c.points })
    else if (mean <= -REASON_FROM && c.points - mean >= REASON_FROM && EASES[c.key]) eases.push({ key: f.key, text: EASES[c.key]!(hourOf(mid)), rank: c.points - mean })
  }
  const out: BestReason[] = [...helps, ...eases].sort((a, b) => b.rank - a.rank).slice(0, 3).map(({ key, text, points }) => ({ key, text, points }))
  // El ritme del dia, sol: la corba sense el temps ni els factors.
  const rhythm = energyCurve(p.risk, [], 6, 24)
  const meanEnergy = rhythm.filter((x) => x.hour >= 9 && x.hour <= 21).reduce((s, x) => s + x.energy, 0) / 13
  const atMid = rhythm.find((x) => x.hour === Math.round(mid))?.energy ?? meanEnergy
  if ((atMid - meanEnergy) * 100 >= REASON_FROM) out.push({ key: 'rhythm', text: 'En aquestes hores la fatiga sol ser més suau' })
  return out
}
