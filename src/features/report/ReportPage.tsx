import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Printer, TriangleAlert } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { factorByKey } from '../../core/catalog'
import { eur } from '../../core/costs/categories'
import { episodeLabel } from '../../core/diary/options'
import { addDays, FEATURES, type FeatureKey } from '../../core/predictor'
import { usePrefs } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { FEATURE_FACTOR, featureLabel, loadReport, episodeHours, NEXT_WEEKS, PAST_WEEKS, type ReportData } from './reportData'

/**
 * Informe per al metge (docs/disseny.md): tècnic i imprimible. Una sola tinta per a les magnituds,
 * colors d'estat només amb icona i etiqueta, marques fines, graella discreta i cap doble eix.
 */

const MONTHS = ['gen', 'febr', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des']
const fmtDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`
const fmtShort = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`
const pct = (x: number) => `${Math.round(x * 100)} %`
const n1 = (x: number) => x.toFixed(1).replace('.', ',')
const n2 = (x: number) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(2).replace('.', ',')

/* Per imprimir: A4, sempre en clar i sense res de l'app al voltant. */
const PRINT_CSS = `
@page { size: A4; margin: 14mm 12mm; }
@media print {
  :root, :root[data-theme] {
    --color-bg: #fff; --color-surface: #fff; --color-ink: #14301f; --color-muted: #4f6b5a;
    --color-primary: #2f7a4f; --color-primary-soft: #d5eedc; --color-line: #d9e5dc; --color-track: #e1ece3;
    --color-tick: #c9d6cd; --color-curve: #3e5c4b; --color-danger: #b3261e; --color-danger-card: #fce9e7;
    color-scheme: light;
  }
  html { font-size: 12px !important; }
  body { background: #fff; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .report section { break-inside: avoid; box-shadow: none !important; border: 1px solid var(--color-line); }
}`

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-card bg-surface p-5 shadow-soft print:rounded-inner print:p-4">
      <h2 className="text-title">{title}</h2>
      {note && <p className="mb-3 text-micro text-muted">{note}</p>}
      {!note && <div className="mb-3" />}
      {children}
    </section>
  )
}

function Tile({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="rounded-card bg-surface p-4 shadow-soft print:border print:border-line print:shadow-none">
      <div className="num text-headline leading-none text-ink">{value}</div>
      <div className="mt-1.5 text-micro text-muted">{label}</div>
    </div>
  )
}

/** Mals dies per setmana: 26 observades i 12 previstes, a la mateixa escala. */
function WeeksChart({ r }: { r: ReportData }) {
  const W = 700
  const H = 230
  const L = 26
  const T = 22
  const B = 168
  const n = r.weeks.length
  const bw = (W - L) / n
  const y = (v: number) => B - (Math.min(7, v) / 7) * (B - T)
  const split = L + PAST_WEEKS * bw
  const xOfDay = (d: string) => L + ((Date.parse(d) - Date.parse(r.weeks[0].start)) / (7 * 86_400_000)) * bw
  const monthTicks = r.weeks.filter((w, i) => i === 0 || w.start.slice(5, 7) !== r.weeks[i - 1].start.slice(5, 7))
  return (
    <figure>
      <div className="-mx-1 overflow-x-auto px-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[600px]" role="img" aria-label="Mals dies per setmana: observats els últims sis mesos i previstos les pròximes dotze setmanes">
          <defs>
            <pattern id="clim" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--color-surface)" />
              <path d="M0 0V6" stroke="var(--color-curve)" strokeWidth="2" opacity="0.45" />
            </pattern>
          </defs>
          {[0, 2, 4, 6].map((v) => (
            <g key={v}>
              <path d={`M${L} ${y(v)}H${W}`} stroke="var(--color-line)" strokeWidth={v ? 1 : 1.5} />
              <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">
                {v}
              </text>
            </g>
          ))}
          {r.weeks.map((w, i) => {
            const x = L + i * bw + 1.5
            const h = B - y(w.value)
            return (
              <g key={w.start}>
                <rect
                  x={x}
                  y={B - Math.max(h, w.value > 0 ? 2 : 0)}
                  width={bw - 3}
                  height={Math.max(h, w.value > 0 ? 2 : 0)}
                  rx={3}
                  fill={!w.future ? 'var(--color-curve)' : w.forecast ? 'var(--color-curve)' : 'url(#clim)'}
                  opacity={!w.future ? 0.9 : w.forecast ? 0.45 : 1}
                >
                  <title>{`Setmana del ${fmtShort(w.start)}: ${w.future ? `${n1(w.value)} mals dies previstos` : `${w.value} mals dies de ${w.logged} registrats`}`}</title>
                </rect>
                {w.relapse && (
                  <g>
                    <path d={`M${x + (bw - 3) / 2} ${y(w.value) - 12}l4 6h-8z`} fill="var(--color-ink)" />
                    <title>Brot</title>
                  </g>
                )}
              </g>
            )
          })}
          <path d={`M${split} ${T - 14}V${B}`} stroke="var(--color-ink)" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x={split + 4} y={T - 6} fontSize="11" fontWeight="700" fill="var(--color-ink)">
            Avui
          </text>
          {/* Episodis (no brots): un punt per episodi; la mida segueix la intensitat. */}
          <text x={L - 6} y={B + 22} textAnchor="end" fontSize="10" fill="var(--color-muted)">
            Ep.
          </text>
          <path d={`M${L} ${B + 18}H${split}`} stroke="var(--color-line)" strokeWidth="1" />
          {r.episodes
            .filter((e) => e.type !== 'brot')
            .map((e) => (
              <circle key={e.id ?? e.start} cx={xOfDay(e.start.slice(0, 10))} cy={B + 18} r={1.5 + e.intensity * 0.7} fill="var(--color-surface)" stroke="var(--color-curve)" strokeWidth="1.5">
                <title>{`${fmtShort(e.start.slice(0, 10))}: ${episodeLabel(e.type)}, intensitat ${e.intensity}`}</title>
              </circle>
            ))}
          {monthTicks.map((w) => (
            <text key={w.start} x={L + r.weeks.indexOf(w) * bw} y={B + 46} fontSize="11" fill="var(--color-muted)">
              {MONTHS[Number(w.start.slice(5, 7)) - 1]}
            </text>
          ))}
        </svg>
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-micro text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-curve opacity-90" /> Observats
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-curve opacity-45" /> Previstos amb la previsió meteo
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="12" height="12" aria-hidden="true">
            <rect width="12" height="12" rx="2" fill="url(#clim)" />
          </svg>
          Previstos amb el clima de l’any passat
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="10" height="8" aria-hidden="true">
            <path d="M5 8l4-7H1z" fill="var(--color-ink)" transform="rotate(180 5 4)" />
          </svg>
          Brot
        </span>
      </figcaption>
    </figure>
  )
}

/** «Tu i la majoria»: per a cada factor, el pes de la població (anella) i el del pacient (punt). */
function WeightsPlot({ r }: { r: ReportData }) {
  const rows = [...FEATURES].sort((a, b) => Math.abs(r.personal.weights[b]) - Math.abs(r.personal.weights[a]))
  const max = Math.max(0.6, ...FEATURES.flatMap((k) => [Math.abs(r.personal.weights[k]), Math.abs(r.population.weights[k])]))
  const lim = Math.ceil(max * 4) / 4
  const x = (v: number) => 50 + (v / lim) * 46
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,7.5rem)_1fr] sm:grid-cols-[minmax(0,10rem)_1fr_6.5rem] items-center gap-x-3 text-micro text-muted">
        <span />
        <span className="flex justify-between whitespace-nowrap text-micro sm:text-micro">
          <span>← protegeix</span>
          <span>més risc →</span>
        </span>
        <span className="hidden text-right sm:block">majoria → pacient</span>
      </div>
      <ul className="mt-1">
        {rows.map((k: FeatureKey) => {
          const Icon = factorByKey[FEATURE_FACTOR[k]].icon
          const p = r.population.weights[k]
          const m = r.personal.weights[k]
          return (
            <li key={k} className="grid min-h-8 grid-cols-[minmax(0,7.5rem)_1fr] sm:grid-cols-[minmax(0,10rem)_1fr_6.5rem] items-center gap-x-3 border-b border-line last:border-0">
              <span className="flex items-center gap-2 py-1 text-micro leading-tight text-ink sm:text-caption">
                <Icon size={16} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
                {featureLabel(k)}
              </span>
              <span className="relative h-5" role="img" aria-label={`${featureLabel(k)}: majoria ${n2(p)}, pacient ${n2(m)}`}>
                <span className="absolute inset-y-0 left-1/2 w-px bg-tick" />
                <span
                  className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-curve opacity-40"
                  style={{
                    left: `${Math.min(x(p), x(m))}%`,
                    width: `${Math.abs(x(m) - x(p))}%`,
                  }}
                />
                <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-muted bg-surface" style={{ left: `${x(p)}%` }} />
                <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-curve ring-2 ring-surface" style={{ left: `${x(m)}%` }} />
              </span>
              <span className="num hidden whitespace-nowrap text-right text-micro text-ink sm:block">
                <span className="text-muted">{n2(p)}</span> → {n2(m)}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-micro text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-full border-2 border-muted bg-surface" /> Majoria (literatura)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-full bg-curve" /> Aquest pacient
        </span>
      </p>
    </div>
  )
}

function Triggers({ r }: { r: ReportData }) {
  if (!r.triggers.length) return <p className="text-caption text-muted">Encara no hi ha prou dies per destacar-ne cap.</p>
  return (
    <ul className="grid gap-3">
      {r.triggers.map((t) => {
        const Icon = factorByKey[FEATURE_FACTOR[t.key]].icon
        return (
          <li key={t.key} className="grid grid-cols-[minmax(0,7.5rem)_1fr_5.5rem] sm:grid-cols-[minmax(0,10rem)_1fr_5.5rem] items-center gap-3">
            <span className="flex items-center gap-2 text-caption font-bold text-ink">
              <Icon size={16} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
              {featureLabel(t.key)}
            </span>
            <span className="relative h-3 rounded-full bg-track" role="img" aria-label={`${pct(t.rate)} de mals dies, contra ${pct(t.base)} habitual`}>
              <span className="absolute inset-y-0 left-0 rounded-full bg-curve" style={{ width: `${t.rate * 100}%` }} />
              <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `${t.base * 100}%` }} title="Taxa habitual" />
            </span>
            <span className="num text-right text-micro text-ink">
              {pct(t.rate)} <span className="text-muted">×{n1(t.rate / Math.max(0.01, t.base))}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Cost({ r }: { r: ReportData }) {
  const c = r.cost
  const legal = c.waits.some((w) => w.legalDays)
  if (!c.total && !c.waits.length) return <p className="text-caption text-muted">Sense despeses registrades.</p>
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile value={eur(c.advancedWhileWaiting)} label="Avançat esperant ajuts" />
        <Tile value={eur(c.total)} label="Despesa total" />
        <Tile value={eur(c.recovered)} label="Ajuts cobrats" />
        <Tile value={eur(c.monthlyNow)} label="Despesa al mes (3 mesos)" />
      </div>
      {c.waits.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-caption">
            <thead className="text-micro text-muted">
              <tr className="border-b border-line">
                <th className="py-1.5 font-semibold">Ajut</th>
                <th className="py-1.5 font-semibold">Sol·licitat</th>
                <th className="py-1.5 text-right font-semibold">Espera</th>
                {legal && <th className="py-1.5 text-right font-semibold">Termini legal</th>}
                <th className="py-1.5 text-right font-semibold">Avançat</th>
              </tr>
            </thead>
            <tbody>
              {c.waits.map((w) => (
                <tr key={w.aid.id ?? w.name} className="border-b border-line last:border-0">
                  <td className="py-1.5 text-ink">
                    {w.name}
                    {w.pending && <span className="ml-1.5 text-micro font-bold text-muted">pendent</span>}
                  </td>
                  <td className="num py-1.5 font-normal text-ink">{w.aid.appliedAt ? fmtShort(w.aid.appliedAt) : '–'}</td>
                  <td className="num py-1.5 text-right text-ink">{w.days} d</td>
                  {legal && <td className="num py-1.5 text-right font-normal text-muted">{w.legalDays ? `${w.legalDays} d` : '–'}</td>}
                  <td className="num py-1.5 text-right text-ink">{eur(w.advanced)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/** Informe per al metge: format A4, es desa com a PDF amb el diàleg d'imprimir. */
export function ReportPage() {
  const nav = useNavigate()
  const prefs = usePrefs()
  const r = useLiveQuery(() => loadReport(prefs), [prefs.sensitivity, prefs.location.lat, prefs.location.lon])
  useEffect(() => {
    document.title = 'Informe de seguiment · Clariana'
    return () => {
      document.title = 'Clariana'
    }
  }, [])
  const save = async () => {
    if (!prefs.consents.doctor) await setConsent('doctor', true)
    print()
  }
  return (
    <main className="report mx-auto max-w-[820px] px-5 pb-16 print:max-w-none print:p-0">
      <style>{PRINT_CSS}</style>
      <div className="flex h-20 items-center justify-between print:hidden">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav('/'))} aria-label="Torna" className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft">
          <ArrowLeft size={22} strokeWidth={2} aria-hidden="true" />
        </button>
        <button onClick={save} className="flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 font-bold text-white">
          <Printer size={22} strokeWidth={2.4} aria-hidden="true" />
          Desa en PDF
        </button>
      </div>

      <header className="mb-5 flex items-end justify-between gap-4 border-b-2 border-ink pb-3">
        <div>
          <h1 className="text-headline leading-tight">Informe de seguiment</h1>
          <p className="text-caption text-muted">
            {prefs.name || 'Pacient'} · {prefs.condition === 'ELA' ? 'Esclerosi lateral amiotròfica' : 'Esclerosi múltiple'}
            {r && ` · ${fmtDate(r.since)} – ${fmtDate(r.today)}`}
          </p>
        </div>
        <img src="/favicon.svg" alt="Clariana" className="size-10" />
      </header>

      {!r ? (
        <p className="text-muted">Calculant…</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile value={`${r.logged}/${r.periodDays}`} label="Dies registrats" />
            <Tile value={r.logged ? pct(r.badDays / r.logged) : '–'} label="Mals dies (fatiga ≥ 7 o episodi ≥ 3)" />
            <Tile value={r.episodes.length - r.relapses.length} label="Episodis" />
            <Tile value={r.relapses.length} label="Brots" />
          </div>

          {(r.long.length > 0 || r.relapses.length > 0) && (
            <section className="rounded-card border-2 border-danger bg-danger-card p-5 print:rounded-inner">
              <h2 className="flex items-center gap-2 text-title text-danger">
                <TriangleAlert size={22} strokeWidth={2.4} aria-hidden="true" />
                Brots i símptomes de més de 24 h
              </h2>
              <p className="mb-2 text-micro text-ink">Fora de l’abast del model (prediu pseudobrots, menys de 24 h). Cal valoració clínica.</p>
              <ul className="grid gap-1 text-caption text-ink">
                {[...r.relapses, ...r.long]
                  .sort((a, b) => a.start.localeCompare(b.start))
                  .map((e) => (
                    <li key={e.id ?? e.start} className="flex gap-3">
                      <span className="num w-24 shrink-0">{fmtShort(e.start.slice(0, 10))}</span>
                      <span className="flex-1">
                        <b>{e.type === 'brot' ? 'Brot' : episodeLabel(e.type)}</b>
                        {e.note ? ` · ${e.note}` : ''}
                      </span>
                      <span className="num shrink-0">{episodeHours(e) >= 48 ? `${Math.round(episodeHours(e) / 24)} dies` : `${Math.round(episodeHours(e))} h`}</span>
                    </li>
                  ))}
              </ul>
            </section>
          )}

          <Section
            title="Mals dies per setmana"
            note={`Últimes ${PAST_WEEKS} setmanes registrades i pròximes ${NEXT_WEEKS} previstes pel model personal (suma del risc diari). Més enllà de la previsió meteo es fa servir el clima del mateix dia de l’any passat i un estat personal habitual.`}
          >
            <WeeksChart r={r} />
          </Section>

          <Section title="Resum mensual">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-caption">
                <thead className="text-micro text-muted">
                  <tr className="border-b border-line">
                    <th className="py-1.5 font-semibold">Mes</th>
                    <th className="py-1.5 text-right font-semibold">Dies</th>
                    <th className="py-1.5 text-right font-semibold">Fatiga mitjana</th>
                    <th className="py-1.5 text-right font-semibold">Mals dies</th>
                    <th className="py-1.5 text-right font-semibold">Episodis</th>
                    <th className="py-1.5 text-right font-semibold">Brots</th>
                  </tr>
                </thead>
                <tbody>
                  {r.months.map((m) => (
                    <tr key={m.month} className="border-b border-line last:border-0">
                      <td className="whitespace-nowrap py-1.5 text-ink">
                        {MONTHS[Number(m.month.slice(5)) - 1]} {m.month.slice(0, 4)}
                      </td>
                      <td className="num py-1.5 text-right font-normal text-ink">{m.logged}</td>
                      <td className="py-1.5 text-right">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-1.5 w-16 rounded-full bg-track" aria-hidden="true">
                            <span
                              className="block h-full rounded-full bg-curve"
                              style={{
                                width: `${((m.fatigue ?? 0) / 10) * 100}%`,
                              }}
                            />
                          </span>
                          <span className="num w-8 text-ink">{m.fatigue === null ? '–' : n1(m.fatigue)}</span>
                        </span>
                      </td>
                      <td className="num py-1.5 text-right font-normal text-ink">{m.bad}</td>
                      <td className="num py-1.5 text-right font-normal text-ink">{m.episodes}</td>
                      <td className="num py-1.5 text-right text-ink">{m.relapses || '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section
            title="Pesos del model: el pacient i la majoria"
            note={`Regressió logística sobre variables estandarditzades (log-odds per desviació estàndard). Personalitzada amb ${r.personal.trainedOn.days} dies i regularització L2 cap als pesos de la literatura (versió ${r.population.version}).`}
          >
            <WeightsPlot r={r} />
          </Section>

          <Section title="Desencadenants principals" note="Proporció de mals dies quan el factor és al quartil desfavorable, contra la taxa habitual del pacient (ratlla).">
            <Triggers r={r} />
          </Section>

          <Section title="Cost ocult" note="Despeses associades a la malaltia i temps d’espera dels ajuts. La xifra clau és el que s’avança de la pròpia butxaca mentre s’espera la resolució.">
            <Cost r={r} />
          </Section>

          <p className="text-micro text-muted">
            Generat amb Clariana el {fmtDate(addDays(r.today, 0))}. Eina d’autoconeixement: no substitueix el diagnòstic. Les dades s’han calculat al dispositiu del pacient.
          </p>
        </div>
      )}
    </main>
  )
}
