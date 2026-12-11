import { Link } from 'react-router'
import { DiaryCard } from '../checkin/DiaryCard'
import { usePrediction } from '../prediction/usePrediction'

export function TodayPage() {
  const p = usePrediction()
  if (!p) return null
  if (p.history === 0)
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold">Demà millor</h1>
        <DiaryCard />
        <p>Encara no hi ha dades. Fes el primer registre o carrega el pacient demo a Ajustos.</p>
        <Link className="underline" to="/ajustos">Anar a Ajustos</Link>
      </div>
    )
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Avui</h1>
      <DiaryCard />
      {[{ t: 'Avui', x: p.today }, { t: 'Demà', x: p.tomorrow }].map(({ t, x }) => (
        <section key={t} className="rounded-2xl border border-gray-200 p-5 dark:border-gray-800">
          <h2 className="text-lg font-semibold">{t}</h2>
          <p className="text-5xl font-bold">{Math.round(x.risk * 100)}%</p>
          <p className="text-sm text-gray-500">risc de mal dia · confiança {Math.round(x.confidence * 100)}%</p>
          <ul className="mt-3 space-y-1 text-sm">
            {x.factors.slice(0, 3).map((f) => (
              <li key={f.key}>
                {f.impact > 0 ? '▲' : '▼'} {f.label}: {f.value.toFixed(1)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
