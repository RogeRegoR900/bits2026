// Comprova que el model aprèn el patró del pacient sintètic: npm run check-model [llavors] [dies]
// Un sol any sintètic té molt de soroll (amb el pes del recent compten uns 85 dies), així que
// es mostra la mitjana i la desviació de diverses llavors, no un sol pacient.
import 'fake-indexeddb/auto'
import { db } from '../src/core/db'
import { loadKey } from '../src/core/crypto/keys'
import { priorFor } from '../src/core/predictor/prior'
import { PROFILES } from '../src/core/synthetic/profiles'
import { addDays, buildSources, featuresFor, labeledHistory } from '../src/core/predictor/features'
import { LogisticPredictor } from '../src/core/predictor/logistic'
import { generateDemo, REPEAT_TRUTH } from '../src/core/synthetic/generate'
import { episodeChance, episodePattern } from '../src/core/predictor/pattern'
import { forecastFeatures, horizonMargin, learnHabits, learnHorizon } from '../src/core/predictor/uncertainty'
import { withSimilarDays } from '../src/core/predictor/similar'

loadKey()
const SEEDS = Number(process.argv[2] ?? 10)
const DAYS = Number(process.argv[3] ?? 365)
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const sd = (xs: number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)))

// Soroll reproduïble per simular l'error de la previsió del temps.
let noiseSeed = 7
const rnd = () => ((noiseSeed = (noiseSeed * 16807) % 2147483647) - 1) / 2147483646
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd())
const WEATHER = ['tempMax', 'coldMin', 'firstCold', 'tempDelta24h', 'humidity', 'pressureDrop24h'] as const
const LEADS = [1, 3, 7]
const HOURS = [0, 1, 3, 6, 12, 24, 72, 168]

for (const profile of PROFILES) {
  const prior = priorFor(profile.sensitivity)
  const weights: Record<string, number[]> = {}
  const briers = { base: [] as number[], model: [] as number[], similar: [] as number[] }
  const repeat: number[] = []
  const ahead = LEADS.map(() => ({ copied: [] as number[], expected: [] as number[], uncertain: [] as number[], inside: [] as number[], width: [] as number[] }))
  const bands = HOURS.map(() => [] as number[])
  const episode = { said: [] as number[], real: [] as number[] }

  for (let seed = 1; seed <= SEEDS; seed++) {
    await generateDemo(profile, { days: DAYS, seed, real: false, gaps: 0.07 })
    const episodes = await db.episodes.toArray()
    const s = buildSources(await db.checkins.toArray(), await db.weather.toArray(), await db.wearable.toArray(), episodes, profile.city)
    const h = labeledHistory(s)
    const m = new LogisticPredictor(prior)
    m.train(h)
    for (const [k, v] of Object.entries(m.getWeights().weights)) (weights[k] ??= []).push(v)

    // Patró d'episodis: després d'un, en ve un altre el mateix dia?
    repeat.push(episodePattern(episodes).pRepeat)

    // Validació: entrena amb tot menys els últims 60 dies i prediu aquests 60 (Brier: més baix, millor).
    const sorted = [...h].sort((a, b) => a.date!.localeCompare(b.date!))
    const train = sorted.slice(0, -60), test = sorted.slice(-60)
    const mt = new LogisticPredictor(prior)
    mt.train(train)
    const brier = (ps: number[]) => mean(ps.map((q, i) => (q - (test[i].badDay ? 1 : 0)) ** 2))
    const rate = train.filter((d) => d.badDay).length / train.length
    briers.base.push(brier(test.map(() => rate)))
    briers.model.push(brier(test.map((d) => mt.predict(d.features).risk)))
    briers.similar.push(brier(test.map((d) => withSimilarDays(mt.predict(d.features), d.features, train, mt.getWeights()).risk)))

    // Probabilitat d'episodi: la mitjana prevista s'assembla a la freqüència real?
    const pat = episodePattern(episodes, test[0].date, train)
    const had = new Set(episodes.filter((e) => e.type !== 'brot').map((e) => e.start.slice(0, 10)))
    episode.said.push(mean(test.map((d) => episodeChance(pat, mt.predict(d.features).risk))))
    episode.real.push(mean(test.map((d) => (had.has(d.date!) ? 1 : 0))))

    // El futur incert: predir un dia sabent només fins a k dies abans, amb error a la previsió del temps.
    const hz = learnHorizon(train, s, (f) => mt.predict(f).risk, [])
    for (const [n, k] of LEADS.entries())
      for (const d of test) {
        const known = addDays(d.date!, -k)
        const upTo = <T>(m: Map<string, T>) => new Map([...m].filter(([day]) => day <= known))
        const sk = { ...s, checkins: upTo(s.checkins), wearable: upTo(s.wearable), episodes: episodes.filter((e) => e.start.slice(0, 10) <= known) }
        const f = forecastFeatures(d.date!, known, sk, learnHabits(sk, known))
        const copied = featuresFor(d.date!, sk)
        for (const key of WEATHER) copied[key] = f.mean[key] = Math.max(0, f.mean[key] + gauss() * (f.sd[key] ?? 0))
        const y = d.badDay ? 1 : 0
        const p = mt.predict(f.mean, '48h', f.sd)
        const a = ahead[n]
        a.copied.push((mt.predict(copied).risk - y) ** 2)
        a.expected.push((mt.predict(f.mean).risk - y) ** 2)
        a.uncertain.push((p.risk - y) ** 2)
        const m = horizonMargin({ state: hz.state, inputs: Array.from({ length: k + 1 }, (_, i) => (i === k ? p.uncertainty!.sd : 0)) }, k * 24)
        a.width.push(m * 100)
        a.inside.push(Math.abs(1 - s.checkins.get(d.date!)!.fatigue * 0.08 - (0.2 + 0.68 * (1 - p.risk))) <= m ? 100 : 0)
      }

    // Com creix la franja des d'ara (no s'ha d'estrènyer mai).
    const today = sorted.at(-1)!.date!
    const habits = learnHabits(s, today)
    const week = Array.from({ length: 8 }, (_, i) => {
      const f = forecastFeatures(addDays(today, i), today, s, habits)
      return m.predict(f.mean, '48h', f.sd)
    })
    const now = learnHorizon(h, s, (f) => m.predict(f).risk, week)
    for (let x = 0; x < 168; x++) if (horizonMargin(now, x + 1) < horizonMargin(now, x)) throw new Error(`La franja s'estreny a ${x} h`)
    HOURS.forEach((x, i) => bands[i].push(horizonMargin(now, x) * 100))
  }

  console.log(`\n${profile.name} (${profile.condition}, ${profile.sensitivity}) · ${SEEDS} llavors de ${DAYS} dies`)
  for (const [k, xs] of Object.entries(weights)) {
    const t = profile.truth[k as never] as number | undefined
    console.log('  ' + k.padEnd(18), prior.weights[k as never].toFixed(2), '→', mean(xs).toFixed(2), '±', sd(xs).toFixed(2), t !== undefined ? `(real ${t})` : '')
  }
  console.log(`  repetició el mateix dia: ${mean(repeat).toFixed(2)} (real ${REPEAT_TRUTH})`)
  console.log(`  Brier últims 60 dies: freqüència ${mean(briers.base).toFixed(3)} · model ${mean(briers.model).toFixed(3)} · model + dies semblants ${mean(briers.similar).toFixed(3)}`)
  console.log(`  episodi el dia: previst ${(mean(episode.said) * 100).toFixed(0)} % · real ${(mean(episode.real) * 100).toFixed(0)} %`)
  for (const [n, a] of ahead.entries())
    console.log(`  a ${LEADS[n]} dies: Brier copiant ${mean(a.copied).toFixed(3)} · esperat ${mean(a.expected).toFixed(3)} · amb incertesa ${mean(a.uncertain).toFixed(3)} · franja ±${mean(a.width).toFixed(0)}, hi cauen ${mean(a.inside).toFixed(0)} % dels dies`)
  console.log(`  franja: ${HOURS.map((x, i) => `${x} h ±${mean(bands[i]).toFixed(0)}`).join(' · ')}`)
}
