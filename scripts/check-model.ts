// Comprova que el model aprèn el patró del pacient sintètic: npx tsx scripts/check-model.ts
import 'fake-indexeddb/auto'
import { db } from '../src/core/db'
import { loadKey } from '../src/core/crypto/keys'
import { priorFor } from '../src/core/predictor/prior'
import { PROFILES } from '../src/core/synthetic/profiles'
import { buildSources, labeledHistory } from '../src/core/predictor/features'
import { LogisticPredictor } from '../src/core/predictor/logistic'
import { generateDemo, REPEAT_TRUTH } from '../src/core/synthetic/generate'
import { episodeChance, episodePattern } from '../src/core/predictor/pattern'
import { energyCurve, wellbeing } from '../src/core/predictor/energy'
import { nowcast } from '../src/core/predictor/nowcast'
import { withSimilarDays } from '../src/core/predictor/similar'
import { forecastFeatures, horizonMargin, learnHabits, learnHorizon } from '../src/core/predictor/uncertainty'
import { addDays, featuresFor } from '../src/core/predictor/features'

loadKey()
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd())
for (const profile of PROFILES) {
  const r = await generateDemo(profile, { days: Number(process.argv[2] ?? 365), real: false })
  const s = buildSources(await db.checkins.toArray(), await db.weather.toArray(), await db.wearable.toArray(), await db.episodes.toArray(), profile.city)
  const h = labeledHistory(s)
  const m = new LogisticPredictor(priorFor(profile.sensitivity))
  m.train(h)
  const w = m.getWeights(), p = m.getPopulationWeights()
  console.log(`\n${profile.name} (${profile.condition}, ${profile.sensitivity})`, r.checkins, 'dies,', h.filter((x) => x.badDay).length, 'mals dies')
  for (const k of Object.keys(w.weights)) {
    const t = profile.truth[k as never] as number | undefined
    console.log('  ' + k.padEnd(18), p.weights[k as never].toFixed(2), '→', w.weights[k as never].toFixed(2), t !== undefined ? `(real ${t})` : '')
  }

  // Patró d'episodis: després d'un, en ve un altre el mateix dia?
  const pat = episodePattern(await db.episodes.toArray())
  console.log(`  repetició el mateix dia: ${pat.pRepeat.toFixed(2)} (real ${REPEAT_TRUTH}), ${pat.repeats}/${pat.days} dies, ${pat.gap.toFixed(1)} h després`)

  // Validació: entrena amb tot menys els últims 60 dies i prediu aquests 60 (Brier: més baix, millor).
  const sorted = [...h].sort((a, b) => a.date!.localeCompare(b.date!))
  const train = sorted.slice(0, -60), test = sorted.slice(-60)
  const mt = new LogisticPredictor(priorFor(profile.sensitivity))
  mt.train(train)
  const brier = (ps: number[]) => (ps.reduce((s, q, i) => s + (q - (test[i].badDay ? 1 : 0)) ** 2, 0) / ps.length).toFixed(3)
  const plain = test.map((d) => mt.predict(d.features).risk)
  const similar = test.map((d) => withSimilarDays(mt.predict(d.features), d.features, train, mt.getWeights()).risk)
  const base = test.map(() => train.filter((d) => d.badDay).length / train.length)
  console.log(`  Brier últims 60 dies: freqüència ${brier(base)} · model ${brier(plain)} · model + dies semblants ${brier(similar)}`)

  // Imprevistos: la probabilitat d'algun episodi el dia (risc del model + ritme de la persona) encerta?
  const eps = await db.episodes.toArray()
  const cut = test[0].date!
  const pt = episodePattern(eps, cut, train)
  const had = (date: string) => eps.some((e) => e.type !== 'brot' && e.start.slice(0, 10) === date)
  const pEp = test.map((d, i) => episodeChance(pt, plain[i]))
  const brierEp = (ps: number[]) => (ps.reduce((s2, q, i) => s2 + (q - (had(test[i].date!) ? 1 : 0)) ** 2, 0) / ps.length).toFixed(3)
  const obs = test.filter((d) => had(d.date!)).length / test.length
  const mean = pEp.reduce((a, b) => a + b, 0) / pEp.length
  console.log(`  episodi el dia: previst ${(mean * 100).toFixed(0)} % · real ${(obs * 100).toFixed(0)} % · Brier constant ${brierEp(test.map(() => pt.pDay))} · amb el risc ${brierEp(pEp)} · hora típica ${pt.startHour.indexOf(Math.max(...pt.startHour))} h`)
  const c0 = energyCurve(0.5, [], 6, 24)
  const c1 = nowcast(c0, '2026-01-01', [], [], pt, 6, 0.5)
  console.log(`  dia de risc 0,5: benestar ${wellbeing(c0)} → ${wellbeing(c1.curve)} comptant imprevistos (${Math.round(c1.unforeseenChance! * 100)} %), franja avall a les 17 h ±${(c1.spread(17).down * 100).toFixed(0)}`)

  // El futur incert: predir el dia i+k sabent només fins al dia i. Amb incertesa (risc mitjà) vs. sense
  // (copiant l'últim registre com si fos segur). Brier dels últims 60 dies a 1, 3 i 7 dies vista.
  const all = [...s.checkins.values()]
  const hz = learnHorizon(train, s, (f) => mt.predict(f).risk, [])
  for (const k of [1, 3, 7]) {
    let bC = 0, bP = 0, bU = 0, inside = 0, width = 0
    for (const d of test) {
      const known = addDays(d.date!, -k)
      const sk = buildSources(all.filter((c) => c.date <= known), await db.weather.toArray(), (await db.wearable.toArray()).filter((x) => x.date <= known), eps.filter((e) => e.start.slice(0, 10) <= known), profile.city)
      const f = forecastFeatures(d.date!, addDays(known, 1), sk, learnHabits(sk, addDays(known, 1)))
      const copied = featuresFor(d.date!, sk)
      // La previsió meteo s'equivoca: soroll amb l'error que suposa el model (aquí el temps és el real).
      for (const key of ['tempMax', 'coldMin', 'firstCold', 'tempDelta24h', 'humidity', 'pressureDrop24h'] as const) f.mean[key] += gauss() * (f.sd[key] ?? 0)
      for (const key of ['tempMax', 'coldMin', 'firstCold', 'tempDelta24h', 'humidity', 'pressureDrop24h'] as const) copied[key] = Math.max(0, f.mean[key])
      f.mean.coldMin = Math.max(0, f.mean.coldMin)
      f.mean.firstCold = Math.max(0, f.mean.firstCold)
      f.mean.tempDelta24h = Math.abs(f.mean.tempDelta24h)
      f.mean.pressureDrop24h = Math.max(0, f.mean.pressureDrop24h)
      const y = d.badDay ? 1 : 0
      bP += (mt.predict(f.mean).risk - y) ** 2
      bC += (mt.predict(copied).risk - y) ** 2
      const p = mt.predict(f.mean, '48h', f.sd)
      bU += (p.risk - y) ** 2
      // Franja: l'energia real d'aquell dia hi cau a dins? (±1 desviació: hauria de ser cap al 68 %)
      const m = horizonMargin({ state: hz.state, inputs: Array.from({ length: k + 1 }, (_, i) => (i === k ? p.uncertainty!.sd : 0)) }, k * 24)
      width += m
      if (Math.abs(1 - s.checkins.get(d.date!)!.fatigue * 0.08 - (0.2 + 0.68 * (1 - p.risk))) <= m) inside++
    }
    console.log(`  ${k} dies vista: Brier copiant l'últim registre ${(bC / test.length).toFixed(3)} · valor esperat ${(bP / test.length).toFixed(3)} · amb incertesa ${(bU / test.length).toFixed(3)} · franja ±${((width / test.length) * 100).toFixed(0)}, hi cauen ${Math.round((inside / test.length) * 100)} %`)
  }

  // Com creix la franja des d'ara mateix.
  const today = addDays(sorted.at(-1)!.date!, 0)
  const habits = learnHabits(s, today)
  const week = Array.from({ length: 8 }, (_, i) => {
    const f = forecastFeatures(addDays(today, i), today, s, habits)
    return m.predict(f.mean, '48h', f.sd)
  })
  const hzNow = learnHorizon(h, s, (f) => m.predict(f).risk, week)
  const at = (x: number) => horizonMargin(hzNow, x) * 100
  for (let x = 0; x < 168; x++) if (at(x + 1) < at(x)) throw new Error(`La franja s'estreny a ${x} h`)
  console.log('  franja: ' + [[0, 'ara'], [1, '1 h'], [3, '3 h'], [6, '6 h'], [12, '12 h'], [24, '1 dia'], [72, '3 dies'], [168, '7 dies']].map(([x, l]) => `${l} ±${at(x as number).toFixed(0)}`).join(' · '))
  console.log(`  persistència: ${Object.entries(habits.rho).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · ')}`)
}
