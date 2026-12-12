import { useEffect } from 'react'
import { aidInfo } from '../costs/aidCatalog'
import { daysBetween } from '../costs/hiddenCost'
import { db, type WeatherHour } from '../db'
import { feverDays } from '../diary/actions'
import { ASK_AFTER_HOURS, shouldAsk } from '../diary/ask'
import { localDay } from '../diary/day'
import { streak } from '../gamification'
import { addDays, bandOf, buildSources, createModel, energyCurve, episodePattern, forecastFeatures, labeledHistory, learnHabits, nowcast, wellbeing } from '../predictor'
import { getPrefs } from '../prefs/prefs'
import { inQuiet, markSent, permission, sentToday, show, type NotifyKind, type NotifyMessage } from './notify'

/**
 * Rellotge d'avisos dins de l'app: cada minut (i en tornar a primer pla) mira quins avisos toquen.
 * Cada tipus surt com a molt un cop al dia i mai dins de les hores de silenci.
 * La predicció es calcula només quan cal i es reaprofita 30 minuts.
 */

const hh = (h: number) => `${h % 24}`
const round = Math.round

let cache: { key: string; at: number; today: number; tomorrow: number; best: string } | null = null

/** Benestar d'avui i de demà (sobre 100) i el millor moment d'avui, amb el mateix model que el Pronòstic. */
async function forecast(today: string) {
  const { location, sensitivity } = getPrefs()
  const key = `${today}|${location.lat},${location.lon}|${sensitivity.join('+')}`
  if (cache && cache.key === key && Date.now() - cache.at < 30 * 60_000) return cache
  const [checkins, weather, wearable, episodes, fevers] = await Promise.all([db.checkins.toArray(), db.weather.toArray(), db.wearable.toArray(), db.episodes.toArray(), feverDays()])
  const sources = buildSources(checkins, weather, wearable, episodes, location, fevers)
  const history = labeledHistory(sources)
  if (!history.length) return null
  const model = createModel(sensitivity)
  model.train(history)
  const tomorrow = addDays(today, 1)
  const hoursOf = (d: string) => weather.filter((w) => w.hour.startsWith(d))
  // Com al Pronòstic: el que encara no se sap entra com a incertesa, i els episodis que poden venir baixen la corba.
  const habits = learnHabits(sources, today)
  const past = history.filter((h) => !h.date || h.date < today)
  const pattern = episodePattern(episodes, today, past)
  const curveOf = (d: string, horizon: '24h' | '48h') => {
    const f = forecastFeatures(d, today, sources, habits)
    const risk = model.predict(f.mean, horizon, f.sd).risk
    return nowcast(energyCurve(risk, hoursOf(d), 6, 24), d, [], [], pattern, undefined, risk).curve
  }
  const curveToday = curveOf(today, '24h')
  const curveTomorrow = curveOf(tomorrow, '48h')
  // Millor moment: la franja contínua a prop del màxim, de 7 a 22 h (com al Pronòstic).
  const day = curveToday.filter((c) => c.hour >= 7 && c.hour <= 22)
  const max = Math.max(...day.map((c) => c.energy))
  const peak = day.find((c) => c.energy === max)!.hour
  const top = new Set(day.filter((c) => c.energy >= max - 0.08).map((c) => c.hour))
  let a = peak
  let b = peak
  while (top.has(a - 1)) a--
  while (top.has(b + 1)) b++
  cache = { key, at: Date.now(), today: wellbeing(curveToday), tomorrow: wellbeing(curveTomorrow), best: `de ${hh(a)} a ${hh(b + 1)} h` }
  return cache
}

/** Calor o canvi brusc d'aquí a unes 2 h (entre 1,5 i 3 h vista). */
function aheadAlert(hours: WeatherHour[], now: Date): NotifyMessage | null {
  const { sensitivity } = getPrefs()
  const temp = new Map(hours.map((h) => [Number(h.hour.slice(11, 13)), h.temp]))
  const h0 = now.getHours()
  for (let h = h0 + 2; h <= Math.min(23, h0 + 3); h++) {
    const t = temp.get(h)
    if (t === undefined) continue
    if (!(sensitivity.includes('cold') && !sensitivity.includes('heat')) && t >= 27) return { title: "D’aquí a 2 h, calor", body: `Arribarà a ${round(t)} °C cap a les ${h} h. Busca un lloc fresc.`, url: '/' }
    const before = temp.get(h - 3)
    if (before !== undefined && Math.abs(t - before) >= 6) {
      const d = round(t - before)
      return { title: "D’aquí a 2 h, canvi brusc", body: `La temperatura ${d < 0 ? 'baixarà' : 'pujarà'} ${Math.abs(d)} °C cap a les ${h} h.`, url: '/' }
    }
  }
  return null
}

async function loggedDays() {
  const [c, e] = await Promise.all([db.checkins.toArray(), db.entries.toArray()])
  return new Set([...c.map((x) => x.date), ...e.map((x) => x.date)])
}

/** Què toca ara de cada tipus (null si no toca). */
async function due(kind: NotifyKind, now: Date, today: string): Promise<NotifyMessage | null> {
  const h = now.getHours() + now.getMinutes() / 60
  switch (kind) {
    case 'morning': {
      if (h < 8 || h >= 11) return null
      const f = await forecast(today)
      return f && { title: 'Bon dia', body: `Avui el millor moment és ${f.best}.`, url: '/' }
    }
    case 'ahead': {
      if (h < 7 || h >= 21) return null
      return aheadAlert(await db.weather.where('hour').startsWith(today).toArray(), now)
    }
    case 'hardTomorrow': {
      if (h < 19 || h >= 21.5) return null
      const f = await forecast(today)
      if (!f || bandOf(f.tomorrow) !== 'bad') return null
      return { title: 'Demà pot ser un dia difícil', body: `Benestar previst: ${f.tomorrow}. Deixa per a un altre dia el que pugui esperar.`, url: '/' }
    }
    case 'streak': {
      if (h < 19 || h >= 21.5) return null
      const days = await loggedDays()
      if (days.has(today)) return null
      const n = streak(days, today)
      return n >= 3 ? { title: `${n} dies seguits`, body: 'Anota avui i no perdis la ratxa.', url: '/diari' } : null
    }
    case 'checkin': {
      // Amb l'app a la vista ja ho demana el Pronòstic; l'avís és per quan és tancada o en segon pla.
      if (h < 8 || h >= 22 || document.visibilityState === 'visible') return null
      if (now.getTime() - Number(localStorage.getItem(CHECKIN_SENT) ?? 0) < ASK_AFTER_HOURS * 3_600_000) return null
      if (!(await shouldAsk(now))) return null
      return { title: 'Com estàs?', body: `Fa més de ${ASK_AFTER_HOURS} h que no ho dius. Com més ho anotes, millor t’entén la previsió.`, url: '/' }
    }
    case 'evening': {
      if (h < 20.5 || h >= 22) return null
      if (sentToday('streak', today) || (await loggedDays()).has(today)) return null
      return { title: 'Com ha anat el dia?', body: 'Tres tocs i ja està.', url: '/diari' }
    }
    case 'aids': {
      if (h < 10 || h >= 13) return null
      for (const a of await db.aids.toArray()) {
        const info = aidInfo(a.kind)
        const name = info?.short ?? a.name
        if (a.payAt === today) return { title: 'Avui cobres un ajut', body: `${name}: hauria d’arribar avui.`, url: '/costos' }
        if (a.status === 'pendent' && a.appliedAt && info?.legalDays) {
          const days = daysBetween(a.appliedAt, today)
          if (days > info.legalDays) return { title: 'Ajut: termini superat', body: `Fa ${days} dies que vas demanar «${name}». El termini legal és de ${info.legalDays}: ja pots reclamar.`, url: '/costos' }
        }
      }
      return null
    }
  }
}

const KINDS: NotifyKind[] = ['morning', 'ahead', 'aids', 'streak', 'hardTomorrow', 'evening', 'checkin']
/** «Com estàs?» pot sortir més d'un cop al dia: cada 2 h com a molt. Es recorda l'instant de l'últim. */
const CHECKIN_SENT = 'clariana:notify-checkin-at'

export async function tick(now = new Date()) {
  if (permission() !== 'granted') return
  const { notify } = getPrefs()
  if (!notify.enabled) return
  if (inQuiet(now.getHours(), notify.quiet)) return
  const today = localDay(now)
  for (const kind of KINDS) {
    const repeats = kind === 'checkin'
    if (!notify[kind] || (!repeats && sentToday(kind, today))) continue
    const m = await due(kind, now, today).catch(() => null)
    if (!m || !(await show(kind, m))) continue
    if (repeats) localStorage.setItem(CHECKIN_SENT, String(now.getTime()))
    else markSent(kind, today)
  }
}

/** Engega el rellotge d'avisos mentre l'app és oberta. */
export function useNotifyScheduler() {
  useEffect(() => {
    let running = false
    const run = async () => {
      if (running) return
      running = true
      await tick().catch(() => {})
      running = false
    }
    const first = setTimeout(run, 5000)
    const id = setInterval(run, 60_000)
    const onVisible = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(first)
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}

export function NotifyScheduler() {
  useNotifyScheduler()
  return null
}
