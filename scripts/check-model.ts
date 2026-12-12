// Comprova que el model aprèn el patró del pacient sintètic: npx tsx scripts/check-model.ts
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
}
