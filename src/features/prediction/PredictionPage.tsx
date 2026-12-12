import { FEATURE_LABELS } from '../../core/predictor/labels'
import { FEATURES } from '../../core/predictor/types'
import { usePrediction } from './usePrediction'

/** Pesos oberts: personal vs. població. Pendent de disseny. */
export function PredictionPage() {
  const p = usePrediction()
  if (!p) return null
  const mine = p.model.getWeights()
  const pop = p.model.getPopulationWeights()
  return (
    <div className="space-y-4">
      <h1 className="text-headline font-bold">Què m'afecta</h1>
      <p className="text-caption text-gray-500">Model obert · après de {mine.trainedOn.days} dies</p>
      <table className="w-full text-caption">
        <thead>
          <tr className="text-left text-gray-500"><th>Factor</th><th>Tu</th><th>Mitjana</th></tr>
        </thead>
        <tbody>
          {FEATURES.map((k) => (
            <tr key={k}>
              <td className="py-1">{FEATURE_LABELS[k].label}</td>
              <td>{mine.weights[k].toFixed(2)}</td>
              <td>{pop.weights[k].toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
