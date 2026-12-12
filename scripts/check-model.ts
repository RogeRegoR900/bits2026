// Comprova que el model aprèn el patró del pacient sintètic: npm run check-model [llavors] [dies]
// Un sol any sintètic té molt de soroll (amb el pes del recent compten uns 85 dies), així que
// es mostra la mitjana i la desviació de diverses llavors, no un sol pacient.
import 'fake-indexeddb/auto'
import { db } from '../src/core/db'
import { loadKey } from '../src/core/crypto/keys'
import { priorFor } from '../src/core/predictor/prior'
import { PROFILES } from '../src/core/synthetic/profiles'
import { buildSources, labeledHistory } from '../src/core/predictor/features'
import { LogisticPredictor } from '../src/core/predictor/logistic'
import { generateDemo, REPEAT_TRUTH } from '../src/core/synthetic/generate'
import { episodePattern } from '../src/core/predictor/pattern'
import { withSimilarDays } from '../src/core/predictor/similar'

loadKey()
const SEEDS = Number(process.argv[2] ?? 10)
const DAYS = Number(process.argv[3] ?? 365)
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const sd = (xs: number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)))

for (const profile of PROFILES) {
  const prior = priorFor(profile.sensitivity)
  const weights: Record<string, number[]> = {}
  const briers = { base: [] as number[], model: [] as number[], similar: [] as number[] }
  const repeat: number[] = []

  for (let seed = 1; seed <= SEEDS; seed++) {
    await generateDemo(profile, { days: DAYS, seed, real: false })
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
  }

  console.log(`\n${profile.name} (${profile.condition}, ${profile.sensitivity}) · ${SEEDS} llavors de ${DAYS} dies`)
  for (const [k, xs] of Object.entries(weights)) {
    const t = profile.truth[k as never] as number | undefined
    console.log('  ' + k.padEnd(18), prior.weights[k as never].toFixed(2), '→', mean(xs).toFixed(2), '±', sd(xs).toFixed(2), t !== undefined ? `(real ${t})` : '')
  }
  console.log(`  repetició el mateix dia: ${mean(repeat).toFixed(2)} (real ${REPEAT_TRUTH})`)
  console.log(`  Brier últims 60 dies: freqüència ${mean(briers.base).toFixed(3)} · model ${mean(briers.model).toFixed(3)} · model + dies semblants ${mean(briers.similar).toFixed(3)}`)
}
