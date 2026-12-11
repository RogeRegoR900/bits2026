import { Link } from 'react-router'
import { useStreak } from '../../core/diary/useDiary'
import { Flame } from '../../ui/Flame'
import { LongSymptomAlert } from './LongSymptomAlert'

/** Targeta de la pantalla Avui: ratxa + accés ràpid al diari. */
export function DiaryCard() {
  const s = useStreak()
  if (!s) return null
  const text = s.count === 0 ? 'Anota qualsevol cosa avui per encendre el foc' : s.loggedToday ? 'Avui ja ho has anotat. Bona feina!' : 'Anota alguna cosa avui perquè no s’apagui'
  return (
    <div className="space-y-4">
      <LongSymptomAlert />
      <Link to="/registre" className="flex min-h-24 items-center gap-4 rounded-3xl border border-gray-200 p-4 dark:border-gray-800">
        <span className={s.loggedToday ? 'text-orange-600' : 'text-gray-500'}>
          <Flame lit={s.loggedToday} size={72} />
        </span>
        <span className="flex-1">
          <span className="block text-3xl font-bold tabular-nums">
            {s.count} {s.count === 1 ? 'dia' : 'dies'}
          </span>
          <span className="block text-base text-gray-600 dark:text-gray-400">{text}</span>
        </span>
        <span aria-hidden="true" className="text-2xl">›</span>
      </Link>
    </div>
  )
}
