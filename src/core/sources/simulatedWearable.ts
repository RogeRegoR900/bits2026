import { db, type WearableDay } from '../db'
import { localDay } from '../diary/day'
import { addDays } from '../predictor/features'
import type { WearableSource } from './wearable'

/** Rellotge simulat: genera dades plausibles per als dies que falten. */
export class SimulatedWearable implements WearableSource {
  readonly name = 'Rellotge simulat'
  async connect() {
    const today = localDay()
    const have = new Set((await db.wearable.toArray()).map((w) => w.date))
    const days: WearableDay[] = []
    for (let i = 30; i >= 0; i--) {
      const date = addDays(today, -i)
      if (have.has(date)) continue
      days.push({
        date,
        restingHr: Math.round(62 + Math.random() * 6),
        hrv: Math.round(38 + Math.random() * 15),
        steps: Math.round(4000 + Math.random() * 5000),
        sleepMin: Math.round(380 + Math.random() * 90),
      })
    }
    await db.wearable.bulkPut(days)
  }
  async getDays(from: string, to: string) {
    return db.wearable.where('date').between(from, to, true, true).toArray()
  }
}
