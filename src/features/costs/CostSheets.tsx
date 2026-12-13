import { useLiveQuery } from 'dexie-react-hooks'
import { Check, CircleCheck, CircleX, ExternalLink, FileCheck, Hourglass, Minus, Pencil, Plus, Repeat, Send, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { AID_CATALOG, aidInfo, type AidInfo } from '../../core/costs/aidCatalog'
import { addAid, addExpense, deleteAid, saveWorkPay, updateAid } from '../../core/costs/actions'
import { CATEGORIES, categoryByKey, eur, workValue } from '../../core/costs/categories'
import { db, type Aid, type CostCategory, type WorkPay } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays } from '../../core/predictor/features'
import { NumPad, parseAmount } from '../../ui/NumPad'
import { TAP } from '../../ui/motion'

/* ---------- peces comunes ---------- */

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-bg p-1">
      {options.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`min-h-12 flex-1 rounded-full px-2 text-caption font-bold transition-colors ${value === o.v ? 'bg-surface text-ink shadow-soft' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const Primary = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <motion.button
    whileTap={TAP}
    disabled={disabled}
    onClick={onClick}
    className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface disabled:bg-track disabled:text-muted"
  >
    {children}
  </motion.button>
)

type When = 'avui' | 'ahir' | 'altre'
function WhenPicker({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const today = localDay()
  const when: When = date === today ? 'avui' : date === addDays(today, -1) ? 'ahir' : 'altre'
  return (
    <div className="flex items-center gap-2">
      <Seg<When>
        label="Quan"
        value={when}
        onChange={(w) => setDate(w === 'avui' ? today : w === 'ahir' ? addDays(today, -1) : addDays(today, -2))}
        options={[
          { v: 'avui', label: 'Avui' },
          { v: 'ahir', label: 'Ahir' },
          { v: 'altre', label: 'Altre' },
        ]}
      />
      {when === 'altre' && (
        <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="min-h-12 rounded-inner border-2 border-line bg-surface px-2 text-ink" aria-label="Dia" />
      )}
    </div>
  )
}

/* ---------- Despesa: una pantalla, categoria + import ---------- */

const EVERY_LABEL = { no: 'Un cop', month: 'Cada mes', week: 'Cada setmana' } as const

/** «Quant cobres?»: per hora o per dia, i quant dura la jornada. */
function PayForm({ pay, onDone }: { pay?: WorkPay; onDone: () => void }) {
  const [unit, setUnit] = useState<WorkPay['unit']>(pay?.unit ?? 'hour')
  const [value, setValue] = useState(pay ? String(pay.rate).replace('.', ',') : '')
  const [dayHours, setDayHours] = useState(workValue(pay).dayHours)
  const n = parseAmount(value)
  const step = 'grid size-12 place-items-center rounded-full bg-bg text-ink disabled:text-muted'
  return (
    <div className="grid gap-2">
      <p className="text-title font-bold leading-snug text-ink">Quant cobres?</p>
      <Seg<WorkPay['unit']>
        label="Cobres per hora o per dia"
        value={unit}
        onChange={(u) => {
          if (u !== unit) setValue('')
          setUnit(u)
        }}
        options={[
          { v: 'hour', label: 'Per hora' },
          { v: 'day', label: 'Per dia' },
        ]}
      />
      <div className="flex items-end justify-center gap-2" aria-live="polite">
        <span className="num text-display text-ink">{value || '0'}</span>
        <span className="num mb-1 text-title text-muted">{unit === 'hour' ? '€ l’hora' : '€ al dia'}</span>
      </div>
      <NumPad value={value} onChange={setValue} max={unit === 'hour' ? 999 : 9999} compact />
      <div className="flex items-center justify-between gap-3">
        <span className="text-caption font-bold text-muted">La teva jornada</span>
        <span className="flex items-center gap-3">
          <button className={step} onClick={() => setDayHours((h) => h - 0.5)} disabled={dayHours <= 1} aria-label="Mitja hora menys">
            <Minus size={22} strokeWidth={2.6} aria-hidden="true" />
          </button>
          <span className="num min-w-14 text-center text-title text-ink" aria-live="polite">
            {dayHours.toLocaleString('ca')} h
          </span>
          <button className={step} onClick={() => setDayHours((h) => h + 0.5)} disabled={dayHours >= 16} aria-label="Mitja hora més">
            <Plus size={22} strokeWidth={2.6} aria-hidden="true" />
          </button>
        </span>
      </div>
      <p className="text-micro text-muted">Es desa xifrat al mòbil i no es comparteix.</p>
      <Primary disabled={n <= 0} onClick={() => saveWorkPay({ rate: n, unit, dayHours }).then(onDone)}>
        Desa el sou
      </Primary>
      <button onClick={onDone} className="min-h-12 rounded-full font-bold text-muted">
        Enrere
      </button>
    </div>
  )
}

export function ExpenseForm({ onDone }: { onDone: () => void }) {
  const [cat, setCat] = useState<CostCategory | null>(null)
  const [value, setValue] = useState('')
  const [every, setEvery] = useState<'no' | 'week' | 'month'>('no')
  const [date, setDate] = useState(localDay())
  const [fullDay, setFullDay] = useState(false)
  const [editPay, setEditPay] = useState(false)
  const pay = useLiveQuery(() => db.workPay.get('me'))
  const info = cat ? categoryByKey[cat] : null
  const hours = !!info?.hours
  const work = workValue(pay)
  const wholeDay = cat === 'feina' && fullDay
  const n = wholeDay ? work.dayHours : parseAmount(value)
  const amount = wholeDay ? work.day : hours ? n * work.hour : n
  if (editPay) return <PayForm pay={pay} onDone={() => setEditPay(false)} />
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {CATEGORIES.map((c) => {
          const Icon = c.icon
          const on = cat === c.key
          return (
            <motion.button
              key={c.key}
              aria-pressed={on}
              whileTap={TAP}
              onClick={() => {
                setCat(c.key)
                if (!!c.hours !== hours) setValue('')
              }}
              className={`flex min-h-[62px] flex-col items-center justify-center gap-0.5 rounded-card border-2 text-micro font-bold leading-tight transition-colors ${
                on ? 'border-primary bg-primary-soft text-ink' : 'border-transparent bg-bg text-ink'
              }`}
            >
              <Icon size={22} strokeWidth={2.2} className={on ? 'text-primary' : 'text-muted'} aria-hidden="true" />
              {c.label}
            </motion.button>
          )
        })}
      </div>

      {cat === 'feina' && (
        <div className="mt-2 grid gap-2">
          <Seg<'hores' | 'jornada'>
            label="Quant has perdut"
            value={fullDay ? 'jornada' : 'hores'}
            onChange={(v) => setFullDay(v === 'jornada')}
            options={[
              { v: 'hores', label: 'Unes hores' },
              { v: 'jornada', label: 'Tota la jornada' },
            ]}
          />
          <button onClick={() => setEditPay(true)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-inner bg-bg px-3 py-1 text-left text-caption font-bold text-ink">
            <span>
              {pay
                ? `El teu sou: ${eur(pay.rate, pay.rate % 1 ? 2 : 0)} ${pay.unit === 'hour' ? 'l’hora' : 'al dia'}`
                : `Posa quant cobres (ara, mitjana de ${eur(work.hour)} l’hora)`}
            </span>
            <Pencil size={22} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="my-2 flex items-end justify-center gap-2" aria-live="polite">
        {wholeDay ? (
          <>
            <span className="num text-display text-ink">{eur(amount, amount % 1 ? 2 : 0)}</span>
            <span className="num mb-1 text-title text-muted">{work.dayHours.toLocaleString('ca')} h</span>
          </>
        ) : (
          <>
            <span className="num text-display text-ink">{value || '0'}</span>
            <span className="num mb-1 text-headline text-muted">{hours ? 'h' : '€'}</span>
            {hours && n > 0 && <span className="num mb-1 ml-2 text-title text-primary">= {eur(amount, amount % 1 ? 2 : 0)}</span>}
          </>
        )}
      </div>

      {!wholeDay && <NumPad value={value} onChange={setValue} decimals={!hours} max={hours ? 24 : 99999} compact />}

      <div className="mt-2 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <WhenPicker date={date} setDate={setDate} />
        </div>
        {!hours && (
          <button
            onClick={() => setEvery((e) => (e === 'no' ? 'month' : e === 'month' ? 'week' : 'no'))}
            aria-label={`Es repeteix: ${EVERY_LABEL[every]}`}
            className={`flex min-h-12 shrink-0 items-center gap-1.5 rounded-full px-4 text-caption font-bold transition-colors ${every === 'no' ? 'border-2 border-transparent bg-bg text-muted' : 'border-2 border-primary bg-primary-soft text-primary'}`}
          >
            <Repeat size={22} strokeWidth={2.6} aria-hidden="true" />
            {EVERY_LABEL[every]}
          </button>
        )}
      </div>

      <Primary
        disabled={!cat || n <= 0}
        onClick={async () => {
          if (!cat || n <= 0) return
          await addExpense({
            date,
            amount: Math.round(amount * 100) / 100,
            category: cat,
            ...(hours ? { hours: n } : {}),
            ...(wholeDay ? { fullDay: true } : {}),
            ...(every !== 'no' && !hours ? { every } : {}),
            note: info?.label,
          })
          onDone()
        }}
      >
        {every !== 'no' && !hours && <Repeat size={22} strokeWidth={2.6} aria-hidden="true" />}
        {!cat ? 'Tria què és' : n <= 0 ? (hours ? 'Quantes hores?' : 'Quant ha costat?') : `Desa ${eur(amount, amount % 1 ? 2 : 0)}`}
      </Primary>
    </div>
  )
}

/* ---------- Ajut: catàleg → estat ---------- */

function AidGrid({ onPick }: { onPick: (a: AidInfo | null) => void }) {
  const list = AID_CATALOG
  return (
    <div className="grid grid-cols-3 gap-2">
      {list.map((a, i) => {
        const Icon = a.icon
        return (
          <motion.button
            key={a.kind}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.025 }}
            whileTap={TAP}
            onClick={() => onPick(a)}
            className="flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-card bg-bg px-1 text-center text-micro font-bold leading-tight text-ink"
          >
            <span className="grid size-12 place-items-center rounded-full bg-surface text-primary">
              <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
            </span>
            {a.short}
          </motion.button>
        )
      })}
      <motion.button whileTap={TAP} onClick={() => onPick(null)} className="flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-line text-micro font-bold text-muted">
        <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
        Un altre
      </motion.button>
    </div>
  )
}

/** Documents del catàleg amb casella: ajuda a preparar la sol·licitud sense oblidar res. */
function DocsChecklist({ info, done, onToggle }: { info: AidInfo; done: string[]; onToggle: (id: string) => void }) {
  return (
    <ul className="grid gap-1.5">
      {info.docs.map((d) => {
        const on = done.includes(d.id)
        return (
          <li key={d.id}>
            <button onClick={() => onToggle(d.id)} aria-pressed={on} className="flex min-h-12 w-full items-center gap-3 rounded-inner bg-bg px-3 text-left text-caption font-semibold text-ink">
              <span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-primary bg-primary text-white' : 'border-line bg-surface'}`}>
                {on && <Check size={16} strokeWidth={3} aria-hidden="true" />}
              </span>
              <span className={on ? 'text-muted line-through' : ''}>{d.label}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

type Stage = 'preparant' | 'pendent' | 'concedit'

export function AidForm({ initialKind, onDone }: { initialKind?: string; onDone: () => void }) {
  const [info, setInfo] = useState<AidInfo | null | undefined>(initialKind ? (aidInfo(initialKind) ?? null) : undefined)
  const [stage, setStage] = useState<Stage>('pendent')
  const [applied, setApplied] = useState(localDay())
  const [resolved, setResolved] = useState(localDay())
  const [value, setValue] = useState('')
  const [docs, setDocs] = useState<string[]>([])
  const [name, setName] = useState('')

  if (info === undefined) return <AidGrid onPick={(a) => setInfo(a)} />

  const n = parseAmount(value)
  const period = info?.period ?? 'once'
  return (
    <div className="grid gap-3">
      {info ? (
        <div className="flex items-start gap-3 rounded-card bg-primary-soft p-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-primary">
            <info.icon size={22} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <div>
            <p className="font-bold leading-snug text-ink">{info.name}</p>
            <p className="mt-1 text-caption leading-snug text-muted">{info.what}</p>
            <a href={info.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-12 items-center gap-1.5 font-bold text-primary">
              <ExternalLink size={22} strokeWidth={2.4} aria-hidden="true" />
              Tràmit oficial
            </a>
          </div>
        </div>
      ) : (
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom de l’ajut o la beca" className="min-h-14 rounded-inner border-2 border-line bg-surface px-4 text-title text-ink placeholder:text-muted" />
      )}

      <Seg<Stage>
        label="En quin punt està"
        value={stage}
        onChange={setStage}
        options={[
          { v: 'preparant', label: 'El preparo' },
          { v: 'pendent', label: 'Demanat' },
          { v: 'concedit', label: 'Concedit' },
        ]}
      />

      {stage === 'preparant' && info && <DocsChecklist info={info} done={docs} onToggle={(id) => setDocs((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]))} />}

      {stage !== 'preparant' && (
        <label className="flex min-h-12 items-center justify-between gap-3 text-caption font-bold text-muted">
          <span className="flex items-center gap-2">
            <Send size={22} strokeWidth={2.4} aria-hidden="true" />
            Demanat el
          </span>
          <input type="date" value={applied} max={localDay()} onChange={(e) => e.target.value && setApplied(e.target.value)} className="min-h-12 rounded-inner border-2 border-line bg-surface px-2 text-ink" />
        </label>
      )}
      {stage === 'concedit' && (
        <>
          <label className="flex min-h-12 items-center justify-between gap-3 text-caption font-bold text-muted">
            <span className="flex items-center gap-2">
              <CircleCheck size={22} strokeWidth={2.4} aria-hidden="true" />
              Concedit el
            </span>
            <input type="date" value={resolved} min={applied} max={localDay()} onChange={(e) => e.target.value && setResolved(e.target.value)} className="min-h-12 rounded-inner border-2 border-line bg-surface px-2 text-ink" />
          </label>
          <div className="flex items-end justify-center gap-2">
            <span className="num text-display text-ink">{value || '0'}</span>
            <span className="num mb-1 text-title text-muted">{period === 'month' ? '€ al mes' : '€'}</span>
          </div>
          <NumPad value={value} onChange={setValue} />
        </>
      )}

      <Primary
        disabled={(!info && !name.trim()) || (stage === 'concedit' && n <= 0)}
        onClick={async () => {
          await addAid({
            kind: info?.kind ?? 'altre',
            name: info?.name ?? name.trim(),
            status: stage,
            period,
            amount: stage === 'concedit' ? n : (info?.typical ?? 0),
            covers: info?.covers ?? [],
            ...(stage !== 'preparant' ? { appliedAt: applied } : {}),
            ...(stage === 'concedit' ? { resolvedAt: resolved, payAt: resolved } : {}),
            ...(stage === 'preparant' ? { docs } : {}),
          })
          onDone()
        }}
      >
        <FileCheck size={22} strokeWidth={2.4} aria-hidden="true" />
        Desa
      </Primary>
    </div>
  )
}

/* ---------- Actualitzar un ajut existent ---------- */

/** Quant es demanava en un ajut denegat: és el que surt a «No concedit». */
function AskedAmount({ aid, value, onChange }: { aid: Aid; value: string; onChange: (v: string) => void }) {
  return (
    <>
      <p className="text-center text-caption font-bold text-muted">Quant demanaves?</p>
      <div className="flex items-end justify-center gap-2">
        <span className="num text-display text-ink">{value || aid.amount || '0'}</span>
        <span className="num mb-1 text-title text-muted">{aid.period === 'month' ? '€ al mes' : '€'}</span>
      </div>
      <NumPad value={value} onChange={onChange} />
    </>
  )
}

export function AidEdit({ id, onDone }: { id: number; onDone: () => void }) {
  const aid = useLiveQuery(() => db.aids.get(id), [id])
  const [value, setValue] = useState('')
  const [answer, setAnswer] = useState<'concedit' | 'denegat' | null>(null)
  const date = localDay()
  const [payIn, setPayIn] = useState<'0' | '30' | '60'>('30')
  if (!aid) return null
  const info = aidInfo(aid.kind)
  const save = (patch: Partial<Aid>) => updateAid(id, patch).then(onDone)

  return (
    <div className="grid gap-3">
      <p className="text-title font-bold leading-snug text-ink">{aid.name}</p>

      {aid.status === 'preparant' && info && (
        <>
          <DocsChecklist info={info} done={aid.docs ?? []} onToggle={(d) => updateAid(id, { docs: (aid.docs ?? []).includes(d) ? (aid.docs ?? []).filter((x) => x !== d) : [...(aid.docs ?? []), d] })} />
          <a href={info.url} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-primary font-bold text-primary">
            <ExternalLink size={22} strokeWidth={2.4} aria-hidden="true" />
            Obre el tràmit oficial
          </a>
          <Primary onClick={() => save({ status: 'pendent', appliedAt: localDay() })}>
            <Send size={22} strokeWidth={2.4} aria-hidden="true" />
            L’he demanat avui
          </Primary>
        </>
      )}

      {aid.status === 'pendent' && (
        <>
          <Seg
            label="Resposta"
            value={answer ?? ('' as 'concedit')}
            onChange={setAnswer}
            options={[
              { v: 'concedit', label: 'Me l’han donat' },
              { v: 'denegat', label: 'Me l’han denegat' },
            ]}
          />
          {answer === 'concedit' && (
            <>
              <div className="flex items-end justify-center gap-2">
                <span className="num text-display text-ink">{value || '0'}</span>
                <span className="num mb-1 text-title text-muted">{aid.period === 'month' ? '€ al mes' : '€'}</span>
              </div>
              <NumPad value={value} onChange={setValue} />
              <p className="flex items-center gap-2 text-caption font-bold text-muted">
                <Hourglass size={22} strokeWidth={2.4} aria-hidden="true" />
                Quan el cobraràs?
              </p>
              <Seg
                label="Quan el cobraràs"
                value={payIn}
                onChange={setPayIn}
                options={[
                  { v: '0', label: 'Ja' },
                  { v: '30', label: 'En 1 mes' },
                  { v: '60', label: 'En 2 mesos' },
                ]}
              />
            </>
          )}
          {answer === 'denegat' && <AskedAmount aid={aid} value={value} onChange={setValue} />}
          {answer && (
            <Primary
              disabled={answer === 'concedit' && !(parseAmount(value) || aid.amount)}
              onClick={() =>
                save(
                  answer === 'concedit'
                    ? { status: 'concedit', resolvedAt: date, amount: parseAmount(value) || aid.amount, payAt: addDays(date, Number(payIn)) }
                    : { status: 'denegat', resolvedAt: date, amount: parseAmount(value) || aid.amount },
                )
              }
            >
              {answer === 'concedit' ? <CircleCheck size={22} strokeWidth={2.4} aria-hidden="true" /> : <CircleX size={22} strokeWidth={2.4} aria-hidden="true" />}
              Desa la resposta
            </Primary>
          )}
        </>
      )}

      {aid.status === 'denegat' && (
        <>
          <AskedAmount aid={aid} value={value} onChange={setValue} />
          <Primary disabled={!parseAmount(value)} onClick={() => save({ amount: parseAmount(value) })}>
            <CircleCheck size={22} strokeWidth={2.4} aria-hidden="true" />
            Desa l’import
          </Primary>
        </>
      )}

      <button onClick={() => deleteAid(id).then(onDone)} className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-full font-bold text-danger">
        <Trash2 size={22} strokeWidth={2.4} aria-hidden="true" />
        Esborra
      </button>
    </div>
  )
}
