import { useState } from 'react'
import { useNavigate } from 'react-router'
import { db } from '../../core/db'
import { isoDay } from '../../core/predictor/features'

const SCALES = [
  { key: 'fatigue', label: 'Fatiga' },
  { key: 'sleepHours', label: 'Hores de son', max: 12 },
  { key: 'stress', label: 'Estrès' },
  { key: 'activity', label: 'Activitat física' },
  { key: 'mood', label: "Estat d'ànim" },
] as const

const SYMPTOMS = ['fatiga', 'formigueig', 'visió borrosa', 'equilibri', 'dolor', 'boira mental']

/** Check-in diari en < 30 s. Esquelet funcional: el disseny definitiu substituirà els controls. */
export function CheckinPage() {
  const nav = useNavigate()
  const [v, setV] = useState({ fatigue: 4, sleepHours: 7, stress: 4, activity: 4, mood: 6 })
  const [symptoms, setSymptoms] = useState<string[]>([])
  return (
    <form
      className="space-y-6"
      onSubmit={async (e) => {
        e.preventDefault()
        await db.checkins.put({ date: isoDay(new Date()), ...v, symptoms })
        nav('/')
      }}
    >
      <h1 className="text-3xl font-bold">Com estàs avui?</h1>
      {SCALES.map((s) => (
        <label key={s.key} className="block">
          <span className="flex justify-between font-medium">
            {s.label} <output>{v[s.key]}</output>
          </span>
          <input
            type="range"
            min={0}
            max={'max' in s ? s.max : 10}
            step={s.key === 'sleepHours' ? 0.5 : 1}
            value={v[s.key]}
            onChange={(e) => setV({ ...v, [s.key]: +e.target.value })}
            className="w-full"
          />
        </label>
      ))}
      <fieldset>
        <legend className="font-medium">Símptomes</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {SYMPTOMS.map((s) => {
            const on = symptoms.includes(s)
            return (
              <button
                type="button"
                key={s}
                aria-pressed={on}
                onClick={() => setSymptoms(on ? symptoms.filter((x) => x !== s) : [...symptoms, s])}
                className={`min-h-12 rounded-full border px-4 ${on ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : ''}`}
              >
                {s}
              </button>
            )
          })}
        </div>
      </fieldset>
      <button className="min-h-14 w-full rounded-2xl bg-gray-900 text-lg font-semibold text-white dark:bg-white dark:text-gray-900">
        Desa
      </button>
    </form>
  )
}
