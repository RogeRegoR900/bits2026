// Comprova que el model aprèn el patró del pacient sintètic: npx tsx scripts/check-model.ts
import 'fake-indexeddb/auto'
import { db } from '../src/core/db'
import { loadKey } from '../src/core/crypto/keys'
import { priorFor } from '../src/core/predictor/prior'
import { PROFILES } from '../src/core/synthetic/profiles'
import { buildSources, labeledHistory } from '../src/core/predictor/features'
import { LogisticPredictor } from '../src/core/predictor/logistic'
import { generateDemo } from '../src/core/synthetic/generate'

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
}
