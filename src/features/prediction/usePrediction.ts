import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays, buildSources, createModel, episodePattern, featuresFor, labeledHistory, withSimilarDays, type Prediction } from '../../core/predictor'
import { usePrefs } from '../../core/prefs/prefs'

/**
 * Entrena el model amb l'historial local (els dies recents pesen més) i prediu avui, demà i la
 * setmana; cada predicció es corregeix amb els dies semblants del teu historial. També aprèn el teu
 * patró d'episodis (si després d'un en sol venir un altre). Es recalcula quan canvien les dades.
 */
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
    const model = createModel(sensitivity)
    const history = labeledHistory(sources)
    model.train(history)
    // Dia local (no UTC): entre 00:00 i 02:00 a Espanya, UTC encara és el dia anterior.
    const today = localDay()
    const w = model.getWeights()
    const past = history.filter((h) => !h.date || h.date < today)
    const predict = (day: string, horizon: Prediction['horizon']) => {
      const f = featuresFor(day, sources)
      return withSimilarDays(model.predict(f, horizon), f, past, w)
    }
    const week = Array.from({ length: 14 }, (_, i) => {
      const day = addDays(today, i)
      return { date: day, prediction: predict(day, i === 0 ? '24h' : '48h') }
    })
    return {
      model,
      history: history.length,
      today: week[0].prediction,
      tomorrow: week[1].prediction,
      week,
      pattern: episodePattern(episodes, today),
    }
  }, [location.lat, location.lon, sensitivity])
}
