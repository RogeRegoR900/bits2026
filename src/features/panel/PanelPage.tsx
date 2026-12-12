import { ArrowLeft, Download, FlaskConical, Hourglass, Scale, Users } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { eur } from '../../core/costs/categories'
import { community, mean, median, savedContribution, type CommunityRecord } from '../../core/costs/community'
import { useWidth } from '../../ui/useWidth'

/**
 * Panell per a entitats i administració: el cost ocult agregat.
 * Tot el que es veu surt de la comunitat sintètica (500 persones) + les aportacions
 * d'aquest dispositiu. Cada gràfic ho diu a sobre: són dades SIMULADES.
 */

const KIND_LABEL: Record<CommunityRecord['kind'], string> = {
  dependencia: 'Dependència',
  discapacitat: 'Grau de discapacitat',
  pua: 'Ajut PUA',
  habitatge: 'Adaptar casa',
}

const card = 'rounded-card bg-surface p-5 shadow-soft'
type Filter = 'tots' | 'EM' | 'ELA'

function Kpi({ icon: Icon, value, label, tone }: { icon: typeof Hourglass; value: string; label: string; tone?: 'danger' }) {
  return (
    <div className={card}>
      <Icon size={22} strokeWidth={2.4} className={tone === 'danger' ? 'text-danger' : 'text-primary'} aria-hidden="true" />
      <p className="num mt-2 text-display text-ink">{value}</p>
      <p className="text-caption leading-snug text-muted">{label}</p>
    </div>
  )
}

/** Histograma d'esperes amb les tres referències: Pla Cura (60), llei (180) i mitjana real (261). */
function WaitHistogram({ rows, you }: { rows: CommunityRecord[]; you?: number[] }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const maxD = 600
  const bins = W < 480 ? 15 : 24
  const counts = Array.from({ length: bins }, (_, i) => rows.filter((r) => r.waitDays >= (i * maxD) / bins && r.waitDays < ((i + 1) * maxD) / bins).length)
  const top = Math.max(1, ...counts)
  const H = 220
  const pad = { l: 4, r: 4, t: 30, b: 28 }
  const x = (d: number) => pad.l + (Math.min(d, maxD) / maxD) * (W - pad.l - pad.r)
  const bw = (W - pad.l - pad.r) / bins
  const [hover, setHover] = useState<number | null>(null)
  const refs = [
    { d: 60, label: '60', anchor: 'middle' },
    { d: 180, label: '180', anchor: 'middle' },
    { d: 261, label: '261', anchor: 'middle' },
  ] as const
  return (
    <div ref={ref}>
    <svg width={W} height={H} className="block overflow-visible" role="img" aria-label="Distribució dels dies d'espera">
      {counts.map((c, i) => {
        const h = (c / top) * (H - pad.t - pad.b)
        const from = Math.round((i * maxD) / bins)
        const over = from >= 180
        return (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
            <motion.rect
              x={pad.l + i * bw + 1}
              width={bw - 2}
              rx={4}
              fill={over ? 'var(--color-danger)' : 'var(--color-primary)'}
              opacity={hover === null || hover === i ? 0.85 : 0.4}
              initial={{ y: H - pad.b, height: 0 }}
              animate={{ y: H - pad.b - h, height: h }}
              transition={{ delay: i * 0.015 }}
            />
            {hover === i && (
              <text x={pad.l + i * bw + bw / 2} y={H - pad.b - h - 6} textAnchor="middle" className="num" fontSize="14" fill="var(--color-ink)">
                {c} · {from}–{from + maxD / bins} d
              </text>
            )}
          </g>
        )
      })}
      {refs.map((r) => (
        <g key={r.d}>
          <line x1={x(r.d)} x2={x(r.d)} y1={pad.t - 6} y2={H - pad.b} stroke="var(--color-ink)" strokeWidth={2} strokeDasharray={r.d === 60 ? '4 4' : undefined} />
          <text x={x(r.d)} y={pad.t - 12} fontSize="14" fontWeight="700" textAnchor={r.anchor} fill="var(--color-ink)">
            {r.label}
          </text>
        </g>
      ))}
      {you?.map((d, i) => (
        <g key={i}>
          <circle cx={x(d)} cy={H - pad.b + 10} r={7} fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth={2} />
        </g>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--color-line)" strokeWidth={2} />
      {[0, 200, 400, 600].map((d) => (
         <text key={d} x={x(d)} y={H - 4} fontSize="14" fill="var(--color-muted)" textAnchor={d === 0 ? 'start' : d === 600 ? 'end' : 'middle'}>
          {d} dies
        </text>
      ))}
    </svg>
    </div>
  )
}

/** Com més s'espera, més es paga: cada punt és una família. */
function Scatter({ rows: all }: { rows: CommunityRecord[] }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const H = 260
  const pad = { l: 48, r: 12, t: 12, b: 30 }
  const maxD = 600
  const maxE = 40000
  const rows = all.filter((r) => r.waitDays <= maxD && r.advanced <= maxE)
  const x = (d: number) => pad.l + (Math.min(d, maxD) / maxD) * (W - pad.l - pad.r)
  const y = (e: number) => H - pad.b - (Math.min(e, maxE) / maxE) * (H - pad.t - pad.b)
  const [hover, setHover] = useState<CommunityRecord | null>(null)
  return (
    <div ref={ref}>
    <svg width={W} height={H} className="block overflow-visible" role="img" aria-label="Dies d'espera i diners avançats per família">
      {[0, 10000, 20000, 30000, 40000].map((e) => (
        <g key={e}>
          <line x1={pad.l} x2={W - pad.r} y1={y(e)} y2={y(e)} stroke="var(--color-line)" strokeWidth={1} />
          <text x={pad.l - 6} y={y(e) + 4} fontSize="14" textAnchor="end" fill="var(--color-muted)">
            {e / 1000}k €
          </text>
        </g>
      ))}
      {rows.map((r) => (
        <circle
          key={r.id}
          cx={x(r.waitDays)}
          cy={y(r.advanced)}
          r={r.you ? 8 : 4.5}
          fill={r.you ? 'var(--color-primary)' : r.condition === 'ELA' ? 'var(--color-ink)' : 'var(--color-muted)'}
          opacity={r.you ? 1 : 0.45}
          stroke={r.you ? 'var(--color-surface)' : undefined}
          strokeWidth={r.you ? 2 : undefined}
          onMouseEnter={() => setHover(r)}
          onMouseLeave={() => setHover(null)}
        />
      ))}
      {hover && (
        <g>
          <rect x={Math.min(x(hover.waitDays) + 8, W - 190)} y={Math.max(y(hover.advanced) - 40, 4)} width={180} height={34} rx={8} fill="var(--color-ink)" />
          <text x={Math.min(x(hover.waitDays) + 18, W - 180)} y={Math.max(y(hover.advanced) - 18, 26)} fontSize="14" fill="var(--color-surface)" className="num">
            {hover.condition} · {hover.waitDays} d · {eur(hover.advanced)}
          </text>
        </g>
      )}
      <line x1={x(180)} x2={x(180)} y1={pad.t} y2={H - pad.b} stroke="var(--color-ink)" strokeWidth={2} />
      {[0, 200, 400, 600].map((d) => (
        <text key={d} x={x(d)} y={H - 8} fontSize="14" fill="var(--color-muted)" textAnchor={d === 600 ? 'end' : 'middle'}>
          {d} d
        </text>
      ))}
    </svg>
    </div>
  )
}

export function PanelPage() {
  const [filter, setFilter] = useState<Filter>('tots')
  const mine = savedContribution()
  const all = useMemo<CommunityRecord[]>(() => {
    const base = community()
    const you = (mine ?? []).map((c, i) => ({ id: 10_000 + i, condition: c.condition, kind: (c.kind in KIND_LABEL ? c.kind : 'dependencia') as CommunityRecord['kind'], waitDays: c.waitDays, pending: c.pending, advanced: c.advanced, monthly: 0, you: true }))
    return [...base, ...you]
  }, [mine])
  const rows = all.filter((r) => filter === 'tots' || r.condition === filter)
  const waits = rows.map((r) => r.waitDays)
  const overLaw = Math.round((rows.filter((r) => r.kind === 'dependencia' && r.waitDays > 180).length / Math.max(1, rows.filter((r) => r.kind === 'dependencia').length)) * 100)
  const kinds = (Object.keys(KIND_LABEL) as CommunityRecord['kind'][]).map((k) => {
    const rs = rows.filter((r) => r.kind === k)
    return { k, n: rs.length, wait: median(rs.map((r) => r.waitDays)), adv: median(rs.map((r) => r.advanced)) }
  })
  const maxWait = Math.max(...kinds.map((k) => k.wait))

  const csv = () => {
    const head = 'malaltia,ajut,dies_espera,pendent,avancat_eur\n'
    const body = rows.map((r) => [r.condition, r.kind, r.waitDays, r.pending ? 1 : 0, r.advanced].join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([head + body], { type: 'text/csv' }))
    a.download = 'clariana-cost-ocult-simulat.csv'
    a.click()
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-5 py-6">
      <header className="flex items-center gap-3">
        <Link to="/" reloadDocument aria-label="Torna a l'app" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface shadow-soft">
          <ArrowLeft size={22} strokeWidth={2.4} aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-headline leading-tight sm:text-headline">Cost ocult de l’EM i l’ELA</h1>
          <p className="flex items-center gap-1.5 text-caption font-bold text-warn">
            <FlaskConical size={16} strokeWidth={2.6} aria-hidden="true" />
            Dades simulades · {rows.length} persones
          </p>
        </div>
      </header>

      <div role="radiogroup" aria-label="Malaltia" className="flex w-fit rounded-full bg-surface p-1 shadow-soft">
        {(['tots', 'EM', 'ELA'] as Filter[]).map((f) => (
          <button key={f} role="radio" aria-checked={filter === f} onClick={() => setFilter(f)} className={`min-h-12 rounded-full px-5 font-bold ${filter === f ? 'bg-primary text-white' : 'text-muted'}`}>
            {f === 'tots' ? 'Totes' : f}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi icon={Hourglass} value={`${Math.round(mean(waits))}`} label="dies d’espera de mitjana" />
        <Kpi icon={Scale} value={`${overLaw} %`} label="de la dependència supera els 180 dies de la llei" tone="danger" />
        <Kpi icon={Users} value={eur(median(rows.map((r) => r.advanced)))} label="avança cada família mentre espera (mediana)" />
      </div>

      <section className={card}>
        <h2 className="text-title">Quant s’espera</h2>
        <p className="text-caption text-muted">Les barres vermelles superen el termini legal.</p>
        <div className="mt-3">
          <WaitHistogram rows={rows} you={rows.filter((r) => r.you).map((r) => r.waitDays)} />
        </div>
        <p className="num mt-2 flex flex-wrap gap-x-4 text-caption text-muted">
          <span>60 · objectiu Pla Cura</span>
          <span>180 · termini legal</span>
          <span>261 · mitjana real</span>
        </p>
      </section>

      <section className={card}>
        <h2 className="text-title">Com més espera, més paga</h2>
        <p className="text-caption text-muted">Cada punt és una família. Gris fosc: ELA. Verd: tu.</p>
        <div className="mt-3">
          <Scatter rows={rows} />
        </div>
      </section>

      <section className={card}>
        <h2 className="text-title">Per tipus d’ajut</h2>
        <ul className="mt-3 space-y-3">
          {kinds.map((k) => (
            <li key={k.k}>
              <div className="flex justify-between text-caption">
                <span className="font-semibold text-ink">{KIND_LABEL[k.k]}</span>
                <span className="num text-ink">
                  {Math.round(k.wait)} d · {eur(k.adv)}
                </span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-track">
                <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${(k.wait / maxWait) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <button onClick={csv} className="flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 font-bold text-ink shadow-soft">
        <Download size={22} strokeWidth={2.4} aria-hidden="true" />
        Descarrega les dades (CSV)
      </button>
      <p className="text-caption text-muted">Calibrat amb: espera mitjana de la dependència a Catalunya de 261 dies (Observatori Estatal de la Dependència, 2026) i despesa familiar de 7.000 a 18.000 € l’any (SEN, 2025).</p>
    </div>
  )
}
