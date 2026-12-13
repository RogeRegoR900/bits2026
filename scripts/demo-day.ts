// Com es veurà el dia de la demo de cada perfil (meteo real): npx tsx scripts/demo-day.ts [perfil] [HH:MM]
// Imprimeix la targeta del dia (amb el consell de l'hora), el risc, el benestar per hores d'avui i de demà, l'avís i els factors que pesen més.
import 'fake-indexeddb/auto'
import { db } from '../src/core/db'
import { loadKey } from '../src/core/crypto/keys'
import { PROFILES } from '../src/core/synthetic/profiles'
import { generateDemo } from '../src/core/synthetic/generate'
import { addDays, attackWindow, bandOf, buildSources, contributions, contributionsAt, energyAt, createModel, energyCurve, episodeChance, episodePattern, fatigueScore, forecastFeatures, hourShift, labeledHistory, learnHabits, nowcast, wellbeing, withSimilarDays } from '../src/core/predictor'
import { localDay } from '../src/core/diary/day'
import { bestOutside, bestReasons, bestWindow, dayCard, dayTitle, explainFactor, stateText } from '../src/features/today/forecast'

loadKey()
const only = process.argv[2]
const at = process.argv[3]
if (at) {
  const [h, m] = at.split(':').map(Number)
  const RealDate = Date
  const fixed = new RealDate()
  fixed.setHours(h, m, 0, 0)
  const t0 = fixed.getTime()
  const start = RealDate.now()
  // @ts-expect-error substitueix Date per fixar l'hora
  globalThis.Date = class extends RealDate {
    constructor(...a: unknown[]) {
      // @ts-expect-error arguments variables
      super(...(a.length ? a : [t0 + (RealDate.now() - start)]))
    }
    static now() {
      return t0 + (RealDate.now() - start)
    }
  }
}

for (const profile of PROFILES.filter((p) => !only || only === '-' || p.id === only)) {
  const t = performance.now()
  const g = await generateDemo(profile, {})
  if (g.weather !== 'real') console.log('  ATENCIÓ: meteo simulada')
  const [checkins, weather, wearable, episodes] = await Promise.all([db.checkins.toArray(), db.weather.toArray(), db.wearable.toArray(), db.episodes.toArray()])
  const sources = buildSources(checkins, weather, wearable, episodes, profile.city)
  const model = createModel(profile.sensitivity)
  const history = labeledHistory(sources)
  model.train(history)
  const today = localDay()
  const w = model.getWeights()
  const past = history.filter((h) => !h.date || h.date < today)
  const habits = learnHabits(sources, today)
  const pattern = episodePattern(episodes, today, past)
  const now = new Date()
  const nowH = now.getHours() + now.getMinutes() / 60
  console.log(`\n== ${profile.name} (${profile.city.name}) · ${history.length} dies · ${((performance.now() - t) / 1000).toFixed(1)} s · p(mal dia) ${(pattern.pDay * 100).toFixed(0)} %`)
  console.log('pesos', Object.entries(w.weights).filter(([, v]) => Math.abs(v) > 0.2).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · '))
  for (const d of [0, 1]) {
    const day = addDays(today, d)
    const f = forecastFeatures(day, today, sources, habits)
    const p = withSimilarDays(model.predict(f.mean, d ? '48h' : '24h', f.sd), f.mean, past, w)
    const hours = weather.filter((x) => x.hour.startsWith(day))
    const base = energyCurve(p.risk, hours, 6, 24, hourShift(p, w, hours))
    const eps = d ? [] : episodes.filter((e) => e.start.startsWith(day))
    const checks = d ? [] : (await db.entries.where('date').equals(day).toArray()).filter((e) => e.kind === 'fatigue').map((e) => ({ hour: Number(e.at.slice(11, 13)) + Number(e.at.slice(14, 16)) / 60, energy: fatigueScore(e.value) / 100 }))
    const live = nowcast(base, day, eps, checks, pattern, d ? undefined : nowH, p.risk)
    const alert = attackWindow(live.curve, episodeChance(pattern, p.risk), { after: d ? 8 : nowH + 1 })
    const row = (c: { hour: number; energy: number }[]) => [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map((h) => String(wellbeing(c, h)).padStart(3)).join('')
    console.log(`${d ? 'demà' : 'avui'} risc ${(p.risk * 100).toFixed(0)} % · mitjana ${wellbeing(live.curve)}${d ? '' : ` · ara ${wellbeing(live.curve, nowH)}`} · avís ${alert ? `${alert.from}-${alert.to} h ${(alert.chance * 100).toFixed(0)} %` : '—'}`)
    console.log('     h:  ' + [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map((h) => String(h).padStart(3)).join(''))
    console.log('  base:  ' + row(base))
    console.log('  live:  ' + row(live.curve))
    // La targeta del dia, com a TodayPage: mitjana del dia, factors sense hora, millor moment fora de l'avís i només si és verd.
    const win = bestWindow(base)
    const shown = contributions(p).map((c) => ({ points: c.points, f: explainFactor(p.factors.find((x) => x.key === c.key)!, hours, win.label, c.impact) }))
    const whole = nowcast(base, day, eps, checks, pattern, undefined, p.risk).curve
    const factorsAt = (h?: number) => (h === undefined ? shown : contributionsAt(p, w, hours.find((x) => Number(x.hour.slice(11, 13)) === h)).map((c) => ({ points: c.points, f: explainFactor(p.factors.find((x) => x.key === c.key)!, hours, win.label, c.impact) })))
    const note = stateText(dayTitle(whole, factorsAt), wellbeing(whole), shown)
    const raw = bestOutside(win, alert)
    const best = raw && bandOf(Math.round(((energyAt(live.curve, raw.from) + energyAt(live.curve, (raw.from + raw.to) / 2) + energyAt(live.curve, raw.to)) / 3) * 100)) === 'good' ? raw : undefined
    console.log(`  ┌ ${note.title}`)
    for (const r of dayCard(note, alert, best, d || nowH < 6 ? undefined : nowH)) console.log(`  │ ${r.label.padEnd(14)}${r.text}`)
    if (best) console.log(`  │ per què millor: ${bestReasons(p, w, hours, best).map((r) => r.text + (r.points !== undefined ? ` +${Math.round(r.points)}` : '')).join(' · ')}`)
    console.log(`  └ també: ${note.more.map((m) => `${m.f.short} ${m.points > 0 ? '+' : '−'}${Math.abs(Math.round(m.points))}`).join(' · ') || '—'}`)
    console.log('  top: ' + p.factors.slice(0, 5).map((x) => `${x.key} ${x.impact.toFixed(2)} (${x.value.toFixed(1)})`).join(' · '))
  }
}
process.exit(0)
