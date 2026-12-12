import { useLiveQuery } from 'dexie-react-hooks'
import { TriangleAlert } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { db } from '../../core/db'
import { endEpisode } from '../../core/diary/actions'
import { hoursSince } from '../../core/diary/day'
import { episodeLabel } from '../../core/diary/options'

/**
 * Pseudobrot (Uhthoff) = menys de 24 h. Si un símptoma anotat porta més de 24 h en curs, pot ser un brot:
 * queda fora de l'abast del model, i l'app avisa i deriva a l'equip clínic. No és un diagnòstic.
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
  const names = long.map((e) => (e.type === 'brot' ? 'els símptomes del brot' : episodeLabel(e.type).toLowerCase())).join(', ')
  return (
    <motion.section role="alert" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mt-3.5 space-y-3 rounded-card border-2 border-danger bg-danger-card p-4 text-ink">
      <h2 className="flex items-center gap-2 text-title text-danger">
        <TriangleAlert size={22} strokeWidth={2.4} aria-hidden="true" />
        Fa més de 24 hores
      </h2>
      <p className="text-caption leading-snug">
        Portes més d’un dia amb {names}. Quan dura tant, <b>pot ser un brot</b>. Parla amb el teu equip clínic perquè ho miri. L’app no pot fer aquest diagnòstic.
      </p>
      <div className="flex flex-wrap gap-2">
        {long.map((e) => (
          <button key={e.id} onClick={() => endEpisode(e.id!)} className="min-h-12 rounded-full bg-surface px-4 font-bold text-ink">
            Ja m’ha passat: {episodeLabel(e.type).toLowerCase()}
          </button>
        ))}
      </div>
    </motion.section>
  )
}
