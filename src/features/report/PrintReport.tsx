import { eur, categoryByKey } from '../../core/costs/categories'
import { episodeLabel } from '../../core/diary/options'
import { FEATURES, type FeatureKey } from '../../core/predictor'
import type { AidStatus, Episode } from '../../core/db'
import { episodeHours, featureLabel, shownWeight, type ReportData, type Trigger, type WeekBar } from './reportData'
import './print.css'

/*
 * Informe detallat: un document A4 seguit, per portar a la consulta. No es veu a la pantalla:
 * es converteix en PDF (pdf.ts). Primer el resum en frases planes; després les taules per a l'equip clínic.
 */

const MONTHS = ['gen', 'febr', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des']
const MONTHS_LONG = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre']
const AID_STATUS: Record<AidStatus, string> = { preparant: 'Preparant', pendent: 'Pendent', concedit: 'Concedit', denegat: 'Denegat' }

const day = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`
const dayYear = (d: string) => `${day(d)} ${d.slice(0, 4)}`
const monthName = (m: string) => `${MONTHS_LONG[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
const n1 = (x: number | null) => (x === null ? '–' : (Math.round(x * 10) / 10 || 0).toFixed(1).replace('.', ','))
const pct = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0)
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const duration = (h: number) => (h >= 48 ? `${Math.round(h / 24)} dies` : h >= 1 ? `${Math.round(h)} h` : '–')

/** El llindar d'un desencadenant, dit amb paraules. */
function situation(t: Trigger) {
  const v = Math.round(t.limit)
  const d = n1(t.limit)
  const more = t.dir > 0 ? 'o més' : 'o menys'
  const text: Record<FeatureKey, string> = {
    tempMax: `màxima de ${v} °C ${more}`,
    coldMin: `mínima de ${Math.round(12 - t.limit)} °C ${t.dir > 0 ? 'o menys' : 'o més'}`,
    firstCold: `${d} °C més fred que les dues setmanes anteriors, ${more}`,
    tempDelta24h: `canvi de ${d} °C ${more} en un dia`,
    daylight: `${d} h de llum ${more}`,
    humidity: `humitat del ${v} % ${more}`,
    pressureDrop24h: `baixada de ${d} hPa ${more}`,
    sleepHours: `${d} h de son ${more}`,
    stress: `estrès de ${v}/10 ${more} el dia abans`,
    activity: `activitat de ${v}/10 ${more} el dia abans`,
    fatigue3d: `fatiga de ${d}/10 ${more} els 3 dies abans`,
    daysSinceRelapse: `fa ${v} dies ${more} de l’últim brot`,
    restingHrDelta: `pols en repòs ${v >= 0 ? '+' : ''}${v} respecte l’habitual, ${more}`,
  }
  return text[t.key]
}

/** Com pesa un factor en aquesta persona, comparat amb la majoria. */
function verdict(me: number, most: number) {
  if (Math.abs(me) < 0.15) return { text: 'Gairebé no m’influeix', tone: '' }
  const tone = me > 0 ? 'bad' : 'good'
  const effect = me > 0 ? 'Em pesa' : 'M’ajuda'
  if (Math.abs(most) >= 0.15 && Math.sign(me) !== Math.sign(most)) return { text: `${effect}, al revés que a la majoria`, tone }
  const ratio = Math.abs(me) / Math.max(0.05, Math.abs(most))
  return { text: `${effect} ${ratio > 1.3 ? 'més que' : ratio < 0.7 ? 'menys que' : 'com'} a la majoria`, tone }
}

/** Barres per setmana: el passat sòlid, el que ve més clar (més encara si és amb el clima de l'any passat). */
function WeeksChart({ weeks }: { weeks: WeekBar[] }) {
  const W = 690
  const H = 170
  const left = 22
  const bottom = 18
  const top = 8
  const step = (W - left) / weeks.length
  const bar = Math.min(34, step - 4)
  // Amb poques setmanes, cada barra porta la seva data; si no, els noms dels mesos.
  const short = weeks.length <= 10
  const label = (w: WeekBar, i: number) => {
    if (short) return day(w.start)
    const month = w.start.slice(5, 7)
    if (i === 1 || i >= weeks.length - 1 || (i > 0 && month === weeks[i - 1].start.slice(5, 7))) return null
    return MONTHS[Number(month) - 1]
  }
  const y = (v: number) => H - bottom - (Math.min(7, v) / 7) * (H - bottom - top)
  const now = weeks.findIndex((w) => w.future)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Dies difícils per setmana">
      {[0, 2, 4, 6].map((v) => (
        <g key={v}>
          <line x1={left} x2={W} y1={y(v)} y2={y(v)} stroke="#d9e5dc" strokeWidth="1" />
          <text x={left - 6} y={y(v) + 3} fontSize="10" textAnchor="end" fill="#4f6b5a">{v}</text>
        </g>
      ))}
      {weeks.map((w, i) => (
        <g key={w.start}>
          {!w.future && !w.logged ? null : (
            <rect x={left + i * step + 2} y={y(w.value)} width={bar} height={H - bottom - y(w.value)} rx="1.5" fill={w.relapse ? '#b3261e' : !w.future ? '#3e5c4b' : w.forecast ? '#8fae9b' : '#c9d6cd'} />
          )}
          {label(w, i) && (
            <text x={left + i * step + 2} y={H - 5} fontSize="10" fill="#4f6b5a">{label(w, i)}</text>
          )}
        </g>
      ))}
      {now > 0 && (
        <g>
          <line x1={left + now * step} x2={left + now * step} y1={0} y2={H - bottom} stroke="#14301f" strokeWidth="1" strokeDasharray="3 3" />
          <text x={left + now * step + 4} y={9} fontSize="10" fontWeight="700" fill="#14301f">Previsió</text>
        </g>
      )}
    </svg>
  )
}

/** Anella = la majoria; punt ple = jo. A la dreta del centre pesa, a l'esquerra ajuda. */
function Dot({ me, most, lim }: { me: number; most: number; lim: number }) {
  const x = (v: number) => 75 + Math.max(-1, Math.min(1, v / lim)) * 68
  return (
    <svg viewBox="0 0 150 14" width="140" height="13" aria-hidden="true">
      <line x1="4" x2="146" y1="7" y2="7" stroke="#e1ece3" strokeWidth="3" strokeLinecap="round" />
      <line x1="75" x2="75" y1="0" y2="14" stroke="#c9d6cd" strokeWidth="1.5" />
      <circle cx={x(most)} cy="7" r="5" fill="#fff" stroke="#4f6b5a" strokeWidth="2" />
      <circle cx={x(me)} cy="7" r="4.5" fill={me > 0 ? '#b3261e' : '#1f7a45'} />
    </svg>
  )
}

function episodeGroups(episodes: Episode[]) {
  const by = new Map<string, Episode[]>()
  for (const e of episodes) if (e.type !== 'brot') by.set(episodeLabel(e.type), [...(by.get(episodeLabel(e.type)) ?? []), e])
  return [...by]
    .map(([label, es]) => {
      const timed = es.map(episodeHours).filter((h) => h > 0)
      return {
        label,
        count: es.length,
        intensity: sum(es.map((e) => e.intensity)) / es.length,
        hours: timed.length ? sum(timed) / timed.length : 0,
        last: es.map((e) => e.start.slice(0, 10)).sort().at(-1)!,
      }
    })
    .sort((a, b) => b.count - a.count)
}

export function PrintReport({ r, name, condition }: { r: ReportData; name: string; condition: string }) {
  const past = r.weeks.filter((w) => !w.future)
  const next = r.weeks.filter((w) => w.future)
  const share = (ws: WeekBar[]) => ({ bad: sum(ws.map((w) => w.value)), logged: sum(ws.map((w) => w.logged)) })
  // La tendència compara les dues meitats del període (l'última setmana, a mitges, queda fora).
  const half = Math.floor((past.length - 1) / 2)
  const before = share(past.slice(0, half))
  const recent = share(past.slice(half, -1))
  const trend = pct(recent.bad, recent.logged) - pct(before.bad, before.logged)
  const worst = r.months.reduce((a, b) => (b.bad > a.bad ? b : a), r.months[0])
  const top = r.triggers[0]
  const hardWeeks = [...next].sort((a, b) => b.value - a.value).slice(0, 3)
  const long = [...r.relapses, ...r.long].sort((a, b) => b.start.localeCompare(a.start))
  const groups = episodeGroups(r.episodes)
  // A la taula, només els factors que pesen en aquesta persona o en la majoria; la resta, en una línia.
  const byWeight = [...FEATURES].sort((a, b) => Math.abs(r.personal.weights[b]) - Math.abs(r.personal.weights[a]))
  const relevant = (k: FeatureKey) => Math.abs(r.personal.weights[k]) >= 0.15 || Math.abs(r.population.weights[k]) >= 0.3
  const factors = byWeight.filter(relevant)
  const minor = byWeight.filter((k) => !relevant(k))
  const lim = Math.max(0.6, ...factors.flatMap((k) => [Math.abs(r.personal.weights[k]), Math.abs(r.population.weights[k])]))
  const c = r.cost
  const contrast = [
    { label: 'Hores de son', unit: ' h', v: r.contrast.sleep },
    { label: 'Fatiga (0–10)', unit: '', v: r.contrast.fatigue },
    { label: 'Estrès (0–10)', unit: '', v: r.contrast.stress },
    { label: 'Activitat (0–10)', unit: '', v: r.contrast.activity },
    { label: 'Temperatura màxima', unit: ' °C', v: r.contrast.tempMax },
  ]

  return (
    <article className="doc">
      <header>
        <div>
          <p className="brand">
            <img src="/sun.svg" alt="" />
            Clariana
          </p>
          <h1>Informe detallat</h1>
          <p>Com he estat, què m’afecta i què m’ha costat</p>
        </div>
        <dl className="who">
          {name && (
            <>
              <dt>Nom</dt>
              <dd>{name}</dd>
            </>
          )}
          <dt>Malaltia</dt>
          <dd>{condition === 'ELA' ? 'ELA' : 'Esclerosi múltiple'}</dd>
          <dt>Període</dt>
          <dd>
            {dayYear(r.since)} – {dayYear(r.today)}
          </dd>
          <dt>Dies anotats</dt>
          <dd>
            {r.logged} de {r.periodDays}
          </dd>
        </dl>
      </header>

      <section>
        <h2>En poques paraules</h2>
        <div className="stats">
          <div className="stat">
            <b>{pct(r.badDays, r.logged)} %</b>
            <span>dies difícils ({r.badDays} dies)</span>
          </div>
          <div className="stat">
            <b>{r.relapses.length}</b>
            <span>possibles brots</span>
          </div>
          <div className="stat">
            <b>{r.episodes.length - r.relapses.length}</b>
            <span>episodis de símptomes</span>
          </div>
          <div className="stat">
            <b>{eur(c.advancedWhileWaiting)}</b>
            <span>pagats abans dels ajuts</span>
          </div>
        </div>
        {r.logged === 0 ? (
          <p>Encara no hi ha dies anotats en aquest període.</p>
        ) : (
          <ul>
            <li>
              De cada 10 dies anotats, <b>{Math.round((r.badDays / r.logged) * 10)}</b> han estat difícils.
            </li>
            {before.logged >= 14 && recent.logged >= 14 && (
              <li>
                La segona meitat del període ha anat <b>{trend <= -5 ? 'millor' : trend >= 5 ? 'pitjor' : 'igual'}</b> que la primera ({pct(recent.bad, recent.logged)} % de dies difícils, abans {pct(before.bad, before.logged)} %).
              </li>
            )}
            {worst && worst.bad > 0 && r.months.filter((m) => m.logged).length > 1 && (
              <li>
                El mes més difícil ha estat <b>{monthName(worst.month)}</b>, amb {worst.bad} dies difícils.
              </li>
            )}
            {top && (
              <li>
                El que més coincideix amb els dies difícils és <b>{featureLabel(top.key).toLowerCase()}</b> ({situation(top)}): {pct(top.rate, 1)} % de dies difícils, quan de costum són el {pct(top.base, 1)} %.
              </li>
            )}
            {hardWeeks[0] && (
              <li>
                La setmana que cal vigilar més és la del <b>{day(hardWeeks[0].start)}</b>.
              </li>
            )}
          </ul>
        )}
        {long.length > 0 && (
          <p className="alert">
            <b>Per comentar amb l’equip clínic:</b> hi ha hagut {long.length === 1 ? 'un símptoma' : `${long.length} símptomes`} de més de 24 hores o possibles brots (detall a l’apartat d’episodis).
          </p>
        )}
        <p className="note">Un «dia difícil» és un dia amb fatiga de 7 sobre 10 o més, o amb un episodi d’intensitat 3 sobre 5 o més.</p>
      </section>

      <section className="keep">
        <h2>{next.length ? 'Com ha anat i què ve' : 'Com ha anat'}</h2>
        <p className="lead">Dies difícils de cada setmana (de 0 a 7).{next.length > 0 && ' A la dreta de la línia, els que s’esperen.'}</p>
        <WeeksChart weeks={r.weeks} />
        <div className="legend">
          <span><i style={{ background: '#3e5c4b' }} />Dies difícils viscuts</span>
          <span><i style={{ background: '#b3261e' }} />Setmana amb possible brot</span>
          {next.length > 0 && (
            <>
              <span><i style={{ background: '#8fae9b' }} />Previsió amb el temps previst</span>
              <span><i style={{ background: '#c9d6cd' }} />Previsió amb el clima de l’any passat</span>
            </>
          )}
        </div>
        {hardWeeks.length > 0 && (
          <p className="note">
            Setmanes amb més risc: {hardWeeks.map((w) => `la del ${day(w.start)} (${n1(w.value)} dies difícils esperats)`).join(', ')}.
          </p>
        )}
      </section>

      <section className="keep">
        <h2>Mes a mes</h2>
        <table>
          <thead>
            <tr>
              <th>Mes</th>
              <th className="r">Dies anotats</th>
              <th className="r">Dies difícils</th>
              <th className="r">Fatiga mitjana (0–10)</th>
              <th className="r">Son mitjà</th>
              <th className="r">Episodis</th>
              <th className="r">Brots</th>
            </tr>
          </thead>
          <tbody>
            {r.months.filter((m) => m.logged || m.episodes || m.relapses).map((m) => (
              <tr key={m.month}>
                <td>{monthName(m.month)}</td>
                <td className="r">{m.logged}</td>
                <td className="r">{m.logged ? `${m.bad} (${pct(m.bad, m.logged)} %)` : '–'}</td>
                <td className="r">{n1(m.fatigue)}</td>
                <td className="r">{m.sleep === null ? '–' : `${n1(m.sleep)} h`}</td>
                <td className="r">{m.episodes}</td>
                <td className={m.relapses ? 'r bad' : 'r'}>{m.relapses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {r.badDays > 0 && r.badDays < r.logged && (
        <section className="keep">
          <h2>Com són els meus dies difícils</h2>
          <p className="lead">Mitjana dels dies difícils comparada amb la resta de dies.</p>
          <table>
            <thead>
              <tr>
                <th>Què</th>
                <th className="r">Dies difícils</th>
                <th className="r">Altres dies</th>
              </tr>
            </thead>
            <tbody>
              {contrast.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td className="r">{n1(row.v.hard)}{row.unit}</td>
                  <td className="r">{n1(row.v.other)}{row.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {r.triggers.length > 0 && (
        <section className="keep">
          <h2>Situacions que coincideixen amb dies difícils</h2>
          <p className="lead">«×2» vol dir el doble de dies difícils que de costum. Són coincidències, no una causa segura.</p>
          <table>
            <thead>
              <tr>
                <th>Factor</th>
                <th>Situació</th>
                <th className="r">Dies difícils</th>
                <th className="r">De costum</th>
                <th className="r">Vegades més</th>
              </tr>
            </thead>
            <tbody>
              {r.triggers.map((t) => (
                <tr key={t.key}>
                  <td><b>{featureLabel(t.key)}</b></td>
                  <td>{situation(t)}</td>
                  <td className="r">{pct(t.rate, 1)} % de {t.n} dies</td>
                  <td className="r">{pct(t.base, 1)} %</td>
                  <td className="r bad">×{n1(t.rate / Math.max(0.01, t.base))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="keep">
        <h2>Jo i la majoria</h2>
        <p className="lead">Quant pesa cada factor en la previsió. Anella: la majoria de persones. Punt ple: jo. Cap a la dreta pesa, cap a l’esquerra ajuda.</p>
        <table>
          <thead>
            <tr>
              <th>Factor</th>
              <th>← ajuda · pesa →</th>
              <th>En el meu cas</th>
              <th className="r">Pes meu</th>
              <th className="r">Pes majoria</th>
            </tr>
          </thead>
          <tbody>
            {factors.map((k) => {
              const me = shownWeight(k, r.personal.weights[k])
              const most = shownWeight(k, r.population.weights[k])
              const v = verdict(me, most)
              return (
                <tr key={k}>
                  <td><b>{featureLabel(k)}</b></td>
                  <td><Dot me={me} most={most} lim={lim} /></td>
                  <td className={v.tone}>{v.text}</td>
                  <td className="r">{n1(me)}</td>
                  <td className="r">{n1(most)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {minor.length > 0 && <p className="note">Gairebé no m’influeixen: {minor.map((k) => featureLabel(k).toLowerCase()).join(', ')}.</p>}
        <p className="note">Pesos d’una regressió logística sobre variables estandarditzades; els de la majoria surten de la literatura. Els meus es calculen només amb els dies d’aquest període: com més dies anotats, més s’ajusten a la persona.</p>
      </section>

      <section>
        <h2>Episodis de símptomes</h2>
        {r.episodes.length === 0 && <p>No s’ha anotat cap episodi en aquest període.</p>}
        {long.length > 0 && (
          <div className="keep">
            <h3>Possibles brots i símptomes de més de 24 hores</h3>
            <table>
              <thead>
                <tr>
                  <th>Data d’inici</th>
                  <th>Símptoma</th>
                  <th className="r">Durada</th>
                  <th className="r">Intensitat (1–5)</th>
                </tr>
              </thead>
              <tbody>
                {long.map((e) => (
                  <tr key={e.id ?? e.start}>
                    <td>{dayYear(e.start)}</td>
                    <td>{episodeLabel(e.type)}{e.ongoing ? ' (en curs)' : ''}</td>
                    <td className="r">{duration(episodeHours(e))}</td>
                    <td className="r">{e.intensity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {groups.length > 0 && (
          <div className="keep">
            <h3>Resum per tipus de símptoma</h3>
            <table>
              <thead>
                <tr>
                  <th>Símptoma</th>
                  <th className="r">Vegades</th>
                  <th className="r">Intensitat mitjana (1–5)</th>
                  <th className="r">Durada mitjana</th>
                  <th className="r">Últim cop</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.label}>
                    <td>{g.label}</td>
                    <td className="r">{g.count}</td>
                    <td className="r">{n1(g.intensity)}</td>
                    <td className="r">{duration(g.hours)}</td>
                    <td className="r">{day(g.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {(c.total > 0 || c.waits.length > 0) && (
        <section>
          <h2>El que m’ha costat</h2>
          <p className="lead">{r.range ? `Pagat i rebut en aquest període (${dayYear(r.since)} – ${dayYear(r.today)}).` : `Tot el que s’ha registrat${r.firstExpense ? ` des del ${dayYear(r.firstExpense)}` : ''}.`}</p>
          <div className="stats keep">
            <div className="stat"><b>{eur(c.total)}</b><span>cost total</span></div>
            <div className="stat"><b>{eur(c.advancedWhileWaiting)}</b><span>avançats mentre esperava un ajut</span></div>
            <div className="stat"><b>{eur(c.recovered)}</b><span>rebuts en ajuts</span></div>
            <div className="stat"><b>{eur(c.neverBack)}</b><span>al meu càrrec fins ara</span></div>
          </div>
          {c.byCategory.length > 0 && (
            <div className="keep">
              <h3>En què</h3>
              <table>
                <thead>
                  <tr><th>Categoria</th><th className="r">Import</th><th className="r">Part del total</th></tr>
                </thead>
                <tbody>
                  {c.byCategory.map((x) => (
                    <tr key={x.category}>
                      <td>{categoryByKey[x.category].label}</td>
                      <td className="r">{eur(x.amount)}</td>
                      <td className="r">{pct(x.amount, c.total)} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="note">La feina perduda es valora a partir de les hores o les jornades no treballades.</p>
            </div>
          )}
          {c.waits.length > 0 && (
            <div className="keep">
              <h3>Ajuts demanats</h3>
              <table>
                <thead>
                  <tr>
                    <th>Ajut</th>
                    <th>Demanat</th>
                    <th>Estat</th>
                    <th className="r">Espera</th>
                    <th className="r">Termini legal</th>
                    <th className="r">Pagat mentrestant</th>
                  </tr>
                </thead>
                <tbody>
                  {c.waits.map((w) => (
                    <tr key={w.aid.id ?? w.name}>
                      <td>{w.name}</td>
                      <td className="nowrap">{dayYear(w.aid.appliedAt!)}</td>
                      <td>{AID_STATUS[w.aid.status]}</td>
                      <td className={w.pending && w.legalDays && w.days > w.legalDays ? 'r bad' : 'r'}>{w.days} dies</td>
                      <td className="r">{w.legalDays ? `${w.legalDays} dies` : '–'}</td>
                      <td className="r">{eur(w.advanced)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="keep">
        <h2>Per a la consulta</h2>
        <p className="lead">Dubtes o canvis que vull comentar:</p>
        <div className="lines">
          <div />
          <div />
          <div />
        </div>
        <p className="note">Informe generat el {dayYear(r.generated)} amb les dades anotades per la persona i el temps de la seva zona. La previsió estima dies de fatiga i pseudobrots, no brots reals: si un símptoma dura més de 24 hores, cal avisar l’equip clínic.</p>
      </section>
    </article>
  )
}
