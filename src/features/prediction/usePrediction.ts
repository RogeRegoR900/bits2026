import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { feverDays } from '../../core/diary/actions'
import { localDay } from '../../core/diary/day'
import { addDays, buildSources, createModel, episodePattern, forecastFeatures, labeledHistory, learnHabits, learnHorizon, withSimilarDays, type Prediction } from '../../core/predictor'
import { usePrefs } from '../../core/prefs/prefs'

/**
 * Entrena el model amb l'historial local (els dies recents pesen més) i prediu avui, demà i la
 * setmana, comptant que com més lluny, menys se sap; cada predicció es corregeix amb els dies semblants del teu historial. També aprèn el teu
 * patró d'episodis (si després d'un en sol venir un altre). Es recalcula quan canvien les dades.
 */
export function usePrediction() {
  const { location, sensitivity } = usePrefs()
  return useLiveQuery(async () => {
    const [checkins, weather, wearable, episodes, fevers] = await Promise.all([
      db.checkins.toArray(),
      db.weather.toArray(),
      db.wearable.toArray(),
      db.episodes.toArray(),
      feverDays(),
    ])
    const sources = buildSources(checkins, weather, wearable, episodes, location, fevers)
    const model = createModel(sensitivity)
    const history = labeledHistory(sources)
    model.train(history)
    // Dia local (no UTC): entre 00:00 i 02:00 a Espanya, UTC encara és el dia anterior.
    const today = localDay()
    const w = model.getWeights()
    const past = history.filter((h) => !h.date || h.date < today)
    // El que encara no se sap (son, estrès, meteo d'aquí a uns dies) entra com a incertesa.
    const habits = learnHabits(sources, today)
    const predict = (day: string, horizon: Prediction['horizon']) => {
      const f = forecastFeatures(day, today, sources, habits)
      return withSimilarDays(model.predict(f.mean, horizon, f.sd), f.mean, past, w)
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
      horizon: learnHorizon(past, sources, (f) => model.predict(f).risk, week.map((d) => d.prediction)),
      pattern: episodePattern(episodes, today, past),
      /** Qualsevol dia, també més enllà de la previsió meteo (amb tota la incertesa). */
      predict: (day: string) => predict(day, '48h'),
    }
  }, [location.lat, location.lon, sensitivity.join()])
}
