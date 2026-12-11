import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { endEpisode } from '../../core/diary/actions'
import { hoursSince } from '../../core/diary/day'
import { db } from '../../core/db'

/**
 * Pseudobrot (Uhthoff) = menys de 24 h. Si un símptoma anotat porta més de 24 h en curs, pot ser un brot real:
 * fora de l'abast del model, l'app avisa i deriva a l'equip clínic. No és un diagnòstic.
 */
export function LongSymptomAlert() {
  const open = useLiveQuery(() => db.episodes.filter((e) => !!e.ongoing).toArray()) ?? []
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  const long = open.filter((e) => hoursSince(e.start, now) >= 24)
  if (!long.length) return null
  return (
    <section role="alert" className="space-y-3 rounded-3xl border-2 border-red-600 bg-red-50 p-5 text-red-950 dark:bg-red-950 dark:text-red-50">
      <h2 className="text-xl font-bold">⚠️ Fa més de 24 hores</h2>
      <p>
        Portes més d'un dia amb {long.map((e) => (e.type === 'brot' ? 'els símptomes del brot' : e.type)).join(', ')}. Una pujada de calor passatgera no sol durar tant:
        <strong> pot ser un brot</strong>. Contacta amb el teu equip clínic perquè ho valori. L'app no pot fer aquest diagnòstic.
      </p>
      <div className="flex flex-wrap gap-2">
        {long.map((e) => (
          <button key={e.id} onClick={() => endEpisode(e.id!)} className="min-h-12 rounded-xl border-2 border-current px-4 font-semibold">
            Ja m'ha passat: {e.type}
          </button>
        ))}
      </div>
    </section>
  )
}
