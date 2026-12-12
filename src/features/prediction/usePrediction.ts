import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { addDays, buildSources, featuresFor, isoDay, labeledHistory } from '../../core/predictor/features'
import { LogisticPredictor } from '../../core/predictor/logistic'
import { priorFor } from '../../core/predictor/prior'
import { usePrefs } from '../../core/prefs/prefs'

/** Entrena el model amb l'historial local i prediu avui i demà. Es recalcula quan canvien les dades. */
export function usePrediction() {
  const { location, sensitivity } = usePrefs()
  return useLiveQuery(async () => {
    const [checkins, weather, wearable, episodes] = await Promise.all([
      db.checkins.toArray(),
      db.weather.toArray(),
      db.wearable.toArray(),
      db.episodes.toArray(),
    ])
    const sources = buildSources(checkins, weather, wearable, episodes, location)
    const model = new LogisticPredictor(priorFor(sensitivity))
    const history = labeledHistory(sources)
    model.train(history)
    const today = isoDay(new Date())
    const tomorrow = addDays(today, 1)
    return {
      model,
      history: history.length,
      today: model.predict(featuresFor(today, sources), '24h'),
      tomorrow: model.predict(featuresFor(tomorrow, sources), '48h'),
      week: Array.from({ length: 7 }, (_, i) => {
        const day = addDays(today, i)
        return { date: day, prediction: model.predict(featuresFor(day, sources), i === 0 ? '24h' : '48h') }
      }),
    }
  }, [location.lat, location.lon, sensitivity])
}
