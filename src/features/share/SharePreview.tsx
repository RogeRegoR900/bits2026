import { CalendarCheck, Hourglass, Radio } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { factorByKey } from '../../core/catalog'
import { localDay } from '../../core/diary/day'
import { bandOf, wellbeing } from '../../core/predictor'
import type { SharedLink } from '../../core/share/link'
import { BAND_INK, Gauge } from '../../ui/Gauge'
import { STATUS, WEEKDAY, dayOf } from '../today/forecast'
import { POP, dayShort, untilShort, viewText } from './labels'
import { curveOf, factorsOf, visibleDays } from './shared'

const MONTH = ['gen', 'feb', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des']

/** Full de calendari amb el mes i el dia. */
function CalendarTile({ date }: { date: string }) {
  const d = dayOf(date)
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={date} {...POP} className="grid w-12 shrink-0 overflow-hidden rounded-[12px] border-2 border-primary bg-surface text-center font-bold leading-none">
        <span className="bg-primary pb-1 pt-0.5 text-micro leading-none text-surface">{MONTH[d.getMonth()]}</span>
        <span className="num py-1 text-body leading-none text-ink">{d.getDate()}</span>
      </motion.span>
    </AnimatePresence>
  )
}

function Fact({ icon: Icon, name, value }: { icon: typeof Radio; name: string; value: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2 rounded-inner bg-surface px-2.5 py-2">
      <Icon size={20} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 leading-tight">
        <span className="block text-micro text-muted">{name}</span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={value} {...POP} className="block text-micro font-bold text-ink">
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  )
}

/**
 * Vista prèvia del que veurà l'altra persona; cada opció de sota hi canvia alguna cosa.
 * El títol és el nom de l'enllaç («Mare»); sense nom, el que llegirà qui l'obri.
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
        <h3 className={`line-clamp-2 min-w-0 flex-1 text-title font-bold leading-tight ${label ? 'text-ink' : 'text-muted'}`}>{label || (link.n ? `Com està ${link.n}` : 'Com estic')}</h3>
        <CalendarTile date={d.d} />
      </div>

      {days.length > 1 && (
        <div className="flex gap-1 rounded-inner bg-track p-1">
          {days.map((dd, i) => {
            const score = wellbeing(curveOf(dd), i === 0 ? nowHour : undefined)
            return (
              <motion.span key={dd.d} {...POP} className={`flex min-w-0 flex-1 items-center justify-center gap-x-1.5 rounded-[12px] py-0.5 text-micro font-bold leading-tight ${days.length > 2 ? 'flex-col' : ''} ${i === 0 ? 'bg-surface text-ink shadow-soft' : 'text-muted'}`}>
                <span>{days.length > 2 ? WEEKDAY[dayOf(dd.d).getDay()] : dayShort(dd.d, today)}</span>
                <span className="num" style={{ color: BAND_INK[bandOf(score)] }}>
                  {score}
                </span>
              </motion.span>
            )
          })}
        </div>
      )}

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

      <div className="grid grid-cols-2 gap-2">
        <Fact icon={link.m === 'd' ? CalendarCheck : Radio} name="Què veu" value={viewText(link.s, link.m === 'd' ? d.d : undefined)} />
        <Fact icon={Hourglass} name="Fins" value={link.x === null ? 'Sense data final' : untilShort(link.x).replace(/^Fins /, '')} />
      </div>
    </section>
  )
}
