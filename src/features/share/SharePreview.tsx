import { CalendarCheck, Hourglass, Radio } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { factorByKey } from '../../core/catalog'
import { localDay } from '../../core/diary/day'
import { addDays, wellbeing } from '../../core/predictor'
import type { SharedLink } from '../../core/share/link'
import { Gauge } from '../../ui/Gauge'
import { STATUS, dayOf } from '../today/forecast'
import { POP, untilShort, viewText } from './labels'
import { curveOf, factorsOf, visibleDays } from './shared'

const MONTH = ['gen', 'feb', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des']

/** Full de calendari amb el mes i els dies que es veuen: «12», «12–13», «12–18». Sempre fa el mateix. */
function CalendarTile({ from, to }: { from: string; to: string }) {
  const a = dayOf(from)
  const b = dayOf(to)
  const month = a.getMonth() === b.getMonth() ? MONTH[a.getMonth()] : `${MONTH[a.getMonth()]}–${MONTH[b.getMonth()]}`
  const days = from === to ? a.getDate() : `${a.getDate()}–${b.getDate()}`
  return (
    <span className="grid w-[4.5rem] shrink-0 overflow-hidden rounded-[14px] border-2 border-primary bg-surface text-center font-bold leading-none">
      <span className="bg-primary pb-1 pt-0.5 text-micro leading-none text-surface">{month}</span>
      <span className="grid h-8 place-items-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={days} {...POP} className="num text-title leading-none text-ink">
            {days}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  )
}

/** Una dada de la targeta, sempre en una sola línia. */
function Fact({ icon: Icon, name, value }: { icon: typeof Radio; name: string; value: string }) {
  return (
    <div className="flex min-h-9 items-center gap-2 text-caption">
      <Icon size={20} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
      <span className="shrink-0 text-muted">{name}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={value} {...POP} className="min-w-0 flex-1 truncate text-right font-bold text-ink">
          {value}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

/**
 * Vista prèvia del que veurà l'altra persona; cada opció de sota hi canvia alguna cosa.
 * El títol és el nom de l'enllaç («Mare»); sense nom queda buit.
 */
export function SharePreview({ link, label }: { link: SharedLink; label: string }) {
  const today = localDay()
  const days = visibleDays(link, today)
  const d = days[0]
  if (!d) return null
  const curve = curveOf(d)
  const now = new Date()
  const h = now.getHours() + now.getMinutes() / 60
  const nowHour = d.d === today && h >= 6 ? h : undefined
  const factors = link.k ? factorsOf(d) : []
  const W = 260
  const H = 80
  const x = (hr: number) => ((hr - 6) / 18) * W
  const y = (e: number) => H - 4 - e * (H - 12)
  const path = curve.map((c, i) => `${i ? 'L' : 'M'}${x(c.hour).toFixed(1)} ${y(c.energy).toFixed(1)}`).join(' ')
  return (
    <section aria-label="Vista prèvia del que veurà" className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-card border-2 border-line bg-bg p-3">
      <div className="flex items-center gap-2">
        <h3 className="line-clamp-2 min-w-0 flex-1 text-title font-bold leading-tight text-ink">{label}</h3>
        <CalendarTile from={d.d} to={link.m === 'd' ? d.d : addDays(d.d, link.s - 1)} />
      </div>

      {/* Alçada fixa: amb causes o sense, la resta del full no es mou. */}
      <div className="flex h-20 items-center gap-3">
        <div className="w-[86px] shrink-0">
          <Gauge score={wellbeing(curve, nowHour)} small />
        </div>
        <div className="relative h-full min-w-0 flex-1 overflow-hidden rounded-inner bg-surface">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
            <path d={`${path} L${W} ${H} L0 ${H} Z`} fill="var(--color-good-soft)" />
            <path d={path} fill="none" stroke="var(--color-curve)" strokeWidth="5" strokeLinejoin="round" opacity={0.4} />
            {nowHour !== undefined && <path d={`M${x(nowHour)} 0V${H}`} stroke="var(--color-ink)" strokeWidth="2" />}
          </svg>
          <AnimatePresence>
            {factors.length > 0 && (
              <motion.div {...POP} className="absolute inset-x-0 bottom-1.5 flex justify-center gap-2">
                {factors.map((f) => {
                  const Icon = factorByKey[f.key].icon
                  const c = STATUS[f.status]
                  return (
                    <span key={f.key} role="img" aria-label={f.label} className="grid size-9 place-items-center rounded-full border-2 border-surface" style={{ background: c.bg, color: c.fg }}>
                      <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
                    </span>
                  )
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="divide-y divide-line rounded-inner bg-surface px-3">
        <Fact icon={link.m === 'd' ? CalendarCheck : Radio} name="Què veu" value={viewText(link.s, link.m === 'd' ? d.d : undefined)} />
        <Fact icon={Hourglass} name="Fins" value={link.x === null ? 'sense data final' : untilShort(link.x).replace(/^Fins /, '')} />
      </div>
    </section>
  )
}
