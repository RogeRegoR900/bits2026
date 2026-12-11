// Comprova que el model aprèn el patró del pacient sintètic: npx tsx scripts/check-model.ts
import 'fake-indexeddb/auto'
import { db } from '../src/core/db'
import { buildSources, labeledHistory } from '../src/core/predictor/features'
import { LogisticPredictor } from '../src/core/predictor/logistic'
import { generateDemoPatient } from '../src/core/synthetic/generate'

const r = await generateDemoPatient({ days: Number(process.argv[2] ?? 365) })
const s = buildSources(await db.checkins.toArray(), await db.weather.toArray(), await db.wearable.toArray(), await db.episodes.toArray())
const h = labeledHistory(s)
const m = new LogisticPredictor()
m.train(h)
const w = m.getWeights(), p = m.getPopulationWeights()
console.log(r, 'mals dies:', h.filter((x) => x.badDay).length)
for (const k of Object.keys(w.weights)) console.log(k.padEnd(18), p.weights[k as never].toFixed(2), '→', w.weights[k as never].toFixed(2))
