import { DiaryTabs } from '../diary/DiaryTabs'
import { Fit, SECTION_TITLE } from '../../ui/kit'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, CircleCheck, CircleX, FileClock, Hourglass, Plus, Repeat, Scale, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useQuick } from '../../app/QuickContext'
import { deleteExpense, stopExpense } from '../../core/costs/actions'
import { AID_CATALOG, aidInfo } from '../../core/costs/aidCatalog'
import { categoryByKey, eur } from '../../core/costs/categories'
import { community, percentile, savedContribution } from '../../core/costs/community'
import { hiddenCost, todayIso, type AidWait } from '../../core/costs/hiddenCost'
import { db, type Aid } from '../../core/db'
import { Piggy } from './Piggy'
import { ContributeSheet } from './Contribute'

const card = 'rounded-card bg-surface p-4 shadow-soft'
const shortDate = (d: string) => new Date(d + 'T12:00').toLocaleDateString('ca', { day: 'numeric', month: 'short' })

/** Línia del temps d'un ajut: de la sol·licitud a avui, amb les marques de 60, 180 i 261 dies. */
function WaitTrack({ w }: { w: AidWait }) {
  const marks = [
    ...(w.legalDays ? [{ d: 60, label: 'Pla Cura', soft: true }] : []),
    ...(w.legalDays ? [{ d: w.legalDays, label: 'Llei' }] : []),
    ...(w.realDays ? [{ d: w.realDays, label: 'Mitjana' }] : []),
  ]
  const max = Math.max(w.days, ...marks.map((m) => m.d)) * 1.08 || 1
  const over = w.legalDays && w.days > w.legalDays
  const color = !w.pending ? 'var(--color-good)' : over ? 'var(--color-danger)' : 'var(--color-warn-ring)'
  return (
    <div className="relative mt-3 h-10" aria-hidden="true">
      <div className="absolute inset-x-0 top-3 h-3 rounded-full bg-track" />
      <motion.div className="absolute left-0 top-3 h-3 rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${(w.days / max) * 100}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      {marks.map((m) => (
        <div key={m.label} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${(m.d / max) * 100}%` }}>
          <span className={`h-[18px] w-[3px] rounded-full ${m.soft ? 'bg-muted/50' : 'bg-ink'}`} />
          <span className="num mt-0.5 whitespace-nowrap text-micro text-muted">
            {m.d}
          </span>
        </div>
      ))}
    </div>
  )
}

function AidRow({ w, onOpen }: { w: AidWait; onOpen: () => void }) {
  const info = aidInfo(w.aid.kind)
  const Icon = info?.icon ?? FileClock
  const over = w.legalDays && w.days > w.legalDays
  return (
    <button onClick={onOpen} className={`${card} w-full text-left`}>
      <div className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-bg text-primary">
          <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-bold text-ink">{info?.short ?? w.name}</span>
          <span className="flex flex-wrap items-center gap-x-1 text-caption font-semibold text-muted">
            {w.pending ? <Hourglass size={16} strokeWidth={2.6} aria-hidden="true" /> : w.aid.status === 'denegat' ? <CircleX size={16} strokeWidth={2.6} aria-hidden="true" /> : <CircleCheck size={16} strokeWidth={2.6} aria-hidden="true" />}
            {w.pending ? 'Esperant' : w.aid.status === 'denegat' ? 'Denegat' : 'Concedit'}
            {w.advanced > 0 && <span className="num ml-1 text-ink">· {eur(w.advanced)}</span>}
          </span>
        </span>
        <span className="text-right">
          <span className={`num block text-headline leading-none ${over ? 'text-danger' : 'text-ink'}`}>{w.days}</span>
          <span className="text-micro font-semibold text-muted">dies</span>
        </span>
      </div>
      {w.pending && w.legalDays && <WaitTrack w={w} />}
    </button>
  )
}

/** El que s'ha demanat i han denegat. Els mensuals se sumen a part: no s'inventa quants mesos haurien estat. */
function NotGranted({ aids, onOpen }: { aids: Aid[]; onOpen: (id?: number) => void }) {
  const sum = (period: Aid['period']) => aids.filter((a) => a.period === period).reduce((s, a) => s + a.amount, 0)
  const once = sum('once')
  const month = sum('month')
  const name = (a: Aid) => aidInfo(a.kind)?.short ?? a.name
  // Amb un sol ajut denegat, la xifra ja és la seva: no cal repetir-la en una llista.
  const only = aids.length === 1 ? aids[0] : undefined
  const head = (
    <>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
        <CircleX size={22} strokeWidth={2.4} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        {(once > 0 || !month) && <span className="num block text-headline leading-tight text-ink">{eur(once)}</span>}
        {month > 0 && (
          <span className="num block text-headline leading-tight text-ink">
            {eur(month)} <span className="text-caption text-muted">al mes</span>
          </span>
        )}
        <span className="block text-caption font-semibold text-muted">
          {only ? `${name(only)}${only.amount ? '' : ' · posa l’import'}` : aids.length ? `${aids.length} ajuts denegats` : 'Cap ajut denegat'}
        </span>
      </span>
    </>
  )
  return (
    <section aria-labelledby="denied-title">
      <h2 id="denied-title" className={SECTION_TITLE}>
        No concedit
      </h2>
      {only ? (
        <button onClick={() => onOpen(only.id)} className={`${card} flex w-full items-center gap-3 text-left`}>
          {head}
          <ChevronRight size={22} strokeWidth={2.4} className="shrink-0 text-muted" aria-hidden="true" />
        </button>
      ) : (
        <div className={card}>
          <div className="flex items-center gap-3">{head}</div>
          {aids.length > 0 && (
            <ul className="mt-2 divide-y divide-line border-t border-line">
              {aids.map((a) => (
                <li key={a.id}>
                  <button onClick={() => onOpen(a.id)} className="flex min-h-12 w-full items-center justify-between gap-3 text-left">
                    <span className="min-w-0 font-semibold text-ink">{name(a)}</span>
                    <span className="num shrink-0 text-caption text-muted">{a.amount ? `${eur(a.amount)}${a.period === 'month' ? '/mes' : ''}` : 'Posa l’import'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

/** «Tu i la resta»: on caus dins de la comunitat (histograma d'esperes). */
function YouAndOthers({ myWait, myAdvanced, onContribute, contributed }: { myWait: number; myAdvanced: number; onContribute: () => void; contributed: boolean }) {
  const people = community()
  const waits = people.map((p) => p.waitDays)
  const bins = 18
  const maxD = 540
  const counts = Array.from({ length: bins }, (_, i) => waits.filter((d) => d >= (i * maxD) / bins && d < ((i + 1) * maxD) / bins).length)
  const top = Math.max(...counts)
  const pWait = percentile(waits, myWait)
  const pAdv = percentile(people.map((p) => p.advanced), myAdvanced)
  const x = (d: number) => `${(Math.min(d, maxD) / maxD) * 100}%`
  return (
    <section aria-labelledby="you-others">
      <div className="flex items-center justify-between">
        <h2 id="you-others" className={SECTION_TITLE}>
          Tu i la resta
        </h2>
        <Link to="/panell" className="flex min-h-12 items-center gap-1 text-caption font-bold text-primary">
          Panell
          <ChevronRight size={22} strokeWidth={2.6} aria-hidden="true" />
        </Link>
      </div>
      <div className={card}>
      <div className="relative h-24" role="img" aria-label={`Esperes més que el ${pWait} % de les persones`}>
        <div className="absolute inset-x-0 bottom-5 flex h-[72px] items-end gap-[2px]">
          {counts.map((c, i) => (
            <motion.div key={i} className="flex-1 rounded-t-[3px] bg-track" initial={{ height: 0 }} animate={{ height: `${(c / top) * 100}%` }} transition={{ delay: i * 0.02 }} />
          ))}
        </div>
        <div className="absolute bottom-5 top-1 w-[2px] bg-ink/40" style={{ left: x(180) }} />
        <span className="num absolute bottom-0 -translate-x-1/2 text-micro text-muted" style={{ left: x(180) }}>
          180
        </span>
        <motion.div className="absolute bottom-5 top-0 flex w-0 flex-col items-center" initial={{ left: '0%' }} animate={{ left: x(myWait) }} transition={{ duration: 0.9, ease: 'easeOut' }}>
          <span className="-mt-1 rounded-full bg-primary px-2 py-0.5 text-micro font-bold text-surface">Tu</span>
          <span className="w-[3px] flex-1 bg-primary" />
        </motion.div>
        <span className="num absolute bottom-0 left-0 text-micro text-muted">0</span>
        <span className="num absolute bottom-0 right-0 text-micro text-muted">540 dies</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="min-h-[5.25rem] min-w-0 rounded-inner bg-bg p-3">
          <Fit className="num text-headline text-ink">{pWait} %</Fit>
          <Fit className="text-caption text-muted">esperen menys</Fit>
        </div>
        <div className="min-h-[5.25rem] min-w-0 rounded-inner bg-bg p-3">
          <Fit className="num text-headline text-ink">{pAdv} %</Fit>
          <Fit className="text-caption text-muted">han avançat menys</Fit>
        </div>
      </div>
      <button onClick={onContribute} className={`mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold ${contributed ? 'bg-primary-soft text-primary' : 'bg-primary text-white'}`}>
        {contributed ? <CircleCheck size={22} strokeWidth={2.4} aria-hidden="true" /> : <Scale size={22} strokeWidth={2.4} aria-hidden="true" />}
        {contributed ? 'Ja hi has aportat les teves xifres' : 'Aporta les teves xifres'}
      </button>
      </div>
    </section>
  )
}

export function CostsPage() {
  const quick = useQuick()
  const [contrib, setContrib] = useState(false)
  const [openExp, setOpenExp] = useState<number | null>(null)
  const raw = useLiveQuery(async () => ({ expenses: await db.expenses.toArray(), aids: await db.aids.toArray() }))
  const data = useMemo(() => (raw ? hiddenCost(raw.expenses, raw.aids) : null), [raw])
  if (!raw || !data) return null

  const today = todayIso()
  const preparing = raw.aids.filter((a) => a.status === 'preparant')
  const longest = data.waits.find((w) => w.pending) ?? data.waits[0]
  const have = new Set(raw.aids.map((a) => a.kind))
  const suggestions = AID_CATALOG.filter((a) => !have.has(a.kind))
  const recent = [...raw.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  const topCat = data.byCategory.slice(0, 5)
  const maxCat = topCat[0]?.amount ?? 1

  return (
    <div className="space-y-4 pt-3.5">
      <DiaryTabs at="costos" />
      {/* Peça principal: la guardiola */}
      <section className={`${card} flex flex-col items-center pt-5 text-center`} aria-labelledby="piggy-title">
        <p id="piggy-title" data-tour="advanced" className="text-caption font-bold text-muted">
          Has avançat mentre esperaves
        </p>
        <motion.p data-tour="advanced" key={Math.round(data.advancedWhileWaiting)} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="num mt-1 text-display text-ink">
          {eur(data.advancedWhileWaiting)}
        </motion.p>
        <div className="mt-2 w-full max-w-[240px]">
          <Piggy total={data.total} recovered={data.recovered} drop={raw.expenses.length} />
        </div>
        <div data-tour="money" className="mt-1 grid w-full grid-cols-2 gap-2 text-left">
          <div className="flex min-w-0 items-center gap-2 rounded-inner bg-good-soft p-3">
            <CircleCheck size={22} strokeWidth={2.4} className="shrink-0 text-good" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <Fit className="num block text-title text-ink">{eur(data.recovered)}</Fit>
              <Fit className="block text-micro font-semibold text-muted">t’han tornat</Fit>
            </span>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-inner bg-danger-soft p-3">
            <CircleX size={22} strokeWidth={2.4} className="shrink-0 text-danger" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <Fit className="num block text-title text-ink">{eur(data.neverBack)}</Fit>
              <span className="block text-micro font-semibold leading-tight text-muted">encara no tornat</span>
            </span>
          </div>
        </div>
        <div data-tour="add" className="mt-3 grid w-full grid-cols-2 gap-2">
          <button onClick={() => quick.open({ kind: 'expense' })} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary font-bold text-surface">
            <Plus size={22} strokeWidth={2.6} aria-hidden="true" />
            Despesa
          </button>
          <button onClick={() => quick.open({ kind: 'aid' })} className="flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-primary font-bold text-primary">
            <Plus size={22} strokeWidth={2.6} aria-hidden="true" />
            Ajut
          </button>
        </div>
      </section>

      {/* Ajuts */}
      {(data.waits.length > 0 || preparing.length > 0) && (
        <section className="space-y-2" aria-labelledby="aids-title">
          <h2 id="aids-title" className={SECTION_TITLE}>
            Ajuts
          </h2>
          {data.nextPayment && (
            <div className="flex items-center gap-3 rounded-card bg-good-card p-4">
              <CircleCheck size={22} strokeWidth={2.4} className="shrink-0 text-good" aria-hidden="true" />
              <span className="flex-1 font-bold text-ink">{aidInfo(data.nextPayment.aid.kind)?.short ?? data.nextPayment.aid.name}</span>
              <span className="text-right">
                <span className="num block text-title text-ink">{eur(data.nextPayment.amount)}</span>
                <span className="text-micro font-semibold text-muted">{shortDate(data.nextPayment.date)}</span>
              </span>
            </div>
          )}
          {data.waits.map((w) => (
            <AidRow key={w.aid.id} w={w} onOpen={() => quick.open({ kind: 'aidEdit', id: w.aid.id })} />
          ))}
          {preparing.map((a) => {
            const info = aidInfo(a.kind)
            const Icon = info?.icon ?? FileClock
            const done = a.docs?.length ?? 0
            const total = info?.docs.length ?? 0
            return (
              <button key={a.id} onClick={() => quick.open({ kind: 'aidEdit', id: a.id })} className={`${card} flex w-full items-center gap-3 text-left`}>
                <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-dashed border-line text-muted">
                  <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug font-bold text-ink">{info?.short ?? a.name}</span>
                  <span className="block text-caption font-semibold text-muted [overflow-wrap:anywhere]">Per demanar</span>
                </span>
                {total > 0 && (
                  <span className="num text-title text-ink">
                    {done}/{total}
                  </span>
                )}
              </button>
            )
          })}
        </section>
      )}

      {longest && <NotGranted aids={raw.aids.filter((a) => a.status === 'denegat')} onOpen={(id) => quick.open({ kind: 'aidEdit', id: id! })} />}

      {longest && <YouAndOthers myWait={longest.days} myAdvanced={data.advancedWhileWaiting} onContribute={() => setContrib(true)} contributed={!!savedContribution()} />}

      {/* On van els diners */}
      {topCat.length > 0 && (
        <section aria-labelledby="cats-title">
          <h2 id="cats-title" className={SECTION_TITLE}>
            On van els diners
          </h2>
          <div className={card}>
          <ul className="space-y-2.5">
            {topCat.map((c, i) => {
              const info = categoryByKey[c.category]
              const Icon = info.icon
              return (
                <li key={c.category} className="flex items-center gap-3">
                  <Icon size={22} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap justify-between gap-x-2 text-caption">
                      <span className="min-w-0 font-semibold text-ink [overflow-wrap:anywhere]">{info.label}</span>
                      <span className="num ml-auto text-ink">{eur(c.amount)}</span>
                    </div>
                    <div className="mt-1 h-2.5 rounded-full bg-track">
                      <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${(c.amount / maxCat) * 100}%` }} transition={{ delay: i * 0.06 }} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-caption text-muted">
            Ara mateix, de mitjana, <span className="num text-ink">{eur(data.monthlyNow)}</span> al mes.
          </p>
          </div>
        </section>
      )}

      {/* Ajuts que pots demanar */}
      {suggestions.length > 0 && (
        <section data-tour="catalog" aria-labelledby="catalog-title">
          <h2 id="catalog-title" className={SECTION_TITLE}>
            Pots demanar
          </h2>
          <div className="-mx-5 mt-2 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-2">
            {suggestions.map((a) => {
              const Icon = a.icon
              return (
                <button key={a.kind} onClick={() => quick.open({ kind: 'aid', aidKind: a.kind })} className="flex w-36 shrink-0 snap-start flex-col items-start gap-2 rounded-card bg-surface p-4 text-left shadow-soft">
                  <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
                    <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="font-bold leading-tight text-ink">{a.short}</span>
                  {a.typical && (
                    <span className="num text-caption text-muted">
                      fins a {eur(a.typical)}
                      {a.period === 'month' ? '/mes' : ''}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Últimes despeses */}
      {recent.length > 0 && (
        <section aria-labelledby="recent-title">
          <h2 id="recent-title" className={SECTION_TITLE}>
            Últimes despeses
          </h2>
          <ul className={`${card} divide-y divide-line !py-1`}>
            {recent.map((e) => {
              const info = categoryByKey[e.category] ?? categoryByKey.altres
              const Icon = info.icon
              const open = openExp === e.id
              return (
                <li key={e.id}>
                  <button onClick={() => setOpenExp(open ? null : e.id!)} className="flex min-h-14 w-full items-center gap-3 text-left">
                    <Icon size={22} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug font-semibold text-ink">{e.note ?? info.label}</span>
                      <span className="flex items-center gap-1 text-micro text-muted">
                        {e.every && <Repeat size={16} strokeWidth={2.6} aria-label="Es repeteix" />}
                        {e.every === 'week' ? 'cada setmana' : e.every === 'month' ? 'cada mes' : shortDate(e.date)}
                        {e.fullDay ? ' · tota la jornada' : e.hours ? ` · ${e.hours.toLocaleString('ca')} h` : ''}
                      </span>
                    </span>
                    <span className="num text-ink">{eur(e.amount, e.amount % 1 ? 2 : 0)}</span>
                  </button>
                  <AnimatePresence>
                    {open && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="flex gap-2 overflow-hidden pb-3">
                        {e.every && !e.until && (
                          <button onClick={() => stopExpense(e.id!, today)} className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-bg font-bold text-ink">
                            <Repeat size={16} strokeWidth={2.6} aria-hidden="true" />
                            Atura-la
                          </button>
                        )}
                        <button onClick={() => deleteExpense(e.id!)} className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-danger-soft font-bold text-danger">
                          <Trash2 size={16} strokeWidth={2.6} aria-hidden="true" />
                          Esborra
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <ContributeSheet open={contrib} onClose={() => setContrib(false)} waits={data.waits} advanced={data.advancedWhileWaiting} />
    </div>
  )
}
