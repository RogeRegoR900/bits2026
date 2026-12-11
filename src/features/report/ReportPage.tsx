import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { episodeLabel } from '../../core/diary/options'
import { addDays, isoDay } from '../../core/predictor/features'
import { FEATURE_LABELS } from '../../core/predictor/labels'
import { FEATURES } from '../../core/predictor/types'
import { usePrediction } from '../prediction/usePrediction'

/** Informe per al metge: format A4, es desa com a PDF amb el diàleg d'imprimir. Pendent de disseny. */
export function ReportPage() {
  const p = usePrediction()
  const since = addDays(isoDay(new Date()), -180)
  const episodes = useLiveQuery(() => db.episodes.where('start').aboveOrEqual(since).toArray(), [since]) ?? []
  if (!p) return null
  const w = p.model.getWeights()
  return (
    <article className="mx-auto max-w-[210mm] space-y-6 p-8 print:p-0">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Informe de seguiment</h1>
          <p className="text-sm text-gray-500">Últims 6 mesos · generat el {new Date().toLocaleDateString('ca')}</p>
        </div>
        <button onClick={() => print()} className="rounded-xl border px-4 py-2 print:hidden">Desa en PDF</button>
      </header>
      <section>
        <h2 className="font-semibold">Episodis ({episodes.length})</h2>
        <ul className="text-sm">
          {episodes.map((e) => (
            <li key={e.id}>{e.start.slice(0, 10)} · {episodeLabel(e.type)} · intensitat {e.intensity}{e.note ? ` · ${e.note}` : ''}</li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-semibold">Predicció</h2>
        <p className="text-sm">Risc de mal dia demà: {Math.round(p.tomorrow.risk * 100)}%</p>
      </section>
      <section>
        <h2 className="font-semibold">Model (pesos oberts)</h2>
        <p className="text-sm text-gray-500">Regressió logística · {w.trainedOn.days} dies · versió {w.version}</p>
        <table className="text-sm">
          <tbody>
            {FEATURES.map((k) => (
              <tr key={k}><td className="pr-6">{FEATURE_LABELS[k].label}</td><td>{w.weights[k].toFixed(2)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </article>
  )
}
