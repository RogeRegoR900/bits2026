import { useLiveQuery } from 'dexie-react-hooks'
import { toBlob } from 'html-to-image'
import { ArrowLeft, BadgeCheck, ChevronLeft, ChevronRight, ExternalLink, FileText, Share, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { factorByKey } from '../../core/catalog'
import { eur } from '../../core/costs/categories'
import { episodeLabel } from '../../core/diary/options'
import { FEATURES, type FeatureKey } from '../../core/predictor'
import { usePrefs } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { FEATURE_FACTOR, featureLabel, loadReport, episodeHours, shownWeight, type ReportData, type ReportRange } from './reportData'
import { Button, Fit } from '../../ui/kit'
import { Sheet } from '../../ui/Sheet'
import { makePdf } from './pdf'
import { PrintReport } from './PrintReport'
import { RangePicker } from './RangePicker'

/*
 * Informe (decisió del 12/12): en lloc d'un document llarg, un carrusel de targetes molt visuals
 * en format 4:5, com un carrusel d'Instagram. Es llisquen de costat i cadascuna es pot compartir
 * com a imatge. El botó de PDF genera a part un document A4 (PrintReport.tsx), pensat per portar-lo
 * a la consulta: les targetes no hi surten.
 */

const MONTHS = ['gen', 'febr', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des']
const MONTHS_LONG = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre']
const fmtShort = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`
const n1 = (x: number) => x.toFixed(1).replace('.', ',')

/** Color de fons de cada targeta: tots de la mateixa família, per alternar sense soroll. */
const TONES = ['bg-primary text-white', 'bg-surface text-ink', 'bg-good-card text-ink', 'bg-surface text-ink', 'bg-warn-card text-ink', 'bg-surface text-ink', 'bg-ink text-white']

function Card({ tone, title, kicker, children, foot }: { tone: string; title: string; kicker: string; children: ReactNode; foot: string }) {
  return (
    // 4:5, però creix si el contingut no hi cap (lletra ampla o text gran): mai trepitja el peu.
    <div className={`flex aspect-[4/5] w-full flex-col rounded-card p-6 shadow-soft ${tone}`}>
      <p className="text-caption font-bold opacity-75">{kicker}</p>
      <h2 className="mt-1 text-headline font-bold leading-tight">{title}</h2>
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
      <p className="mt-3 flex items-center gap-2 text-micro font-bold opacity-70">
        <img src="/favicon.svg" alt="" className="size-5" />
        {foot}
      </p>
    </div>
  )
}

function Big({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="min-w-0">
      <Fit className="num text-display leading-none">{value}</Fit>
      <Fit className="mt-1 text-caption font-bold opacity-75">{label}</Fit>
    </div>
  )
}

/** Quadradets de les últimes setmanes: verd, groc o vermell segons quants mals dies. */
function WeekDots({ r }: { r: ReportData }) {
  const past = r.weeks.filter((w) => !w.future)
  return (
    <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1.5" aria-label="Setmanes passades">
      {past.map((w) => {
        const share = w.logged ? w.value / w.logged : 0
        const c = !w.logged ? 'bg-white/25' : share >= 0.4 ? 'bg-danger' : share >= 0.15 ? 'bg-warn-ring' : 'bg-white'
        return <span key={w.start} title={fmtShort(w.start)} className={`aspect-square rounded-[5px] ${c}`} />
      })}
    </div>
  )
}

function Cover({ r, name, condition, foot }: { r: ReportData; name: string; condition: string; foot: string }) {
  const good = r.logged ? Math.round((r.goodDays / r.logged) * 100) : 0
  return (
    <Card tone={TONES[0]} kicker={`${fmtShort(r.since)} – ${fmtShort(r.today)}`} title={name ? `Els últims 6 mesos de ${name}` : 'Els meus últims 6 mesos'} foot={foot}>
      <p className="text-body opacity-85">{condition}</p>
      <div className="mt-auto grid grid-cols-2 gap-4">
        <Big value={`${good} %`} label="dies bons" />
        <Big value={r.logged} label="dies anotats" />
      </div>
      <div className="mt-6">
        <WeekDots r={r} />
        <p className="mt-2 text-micro font-bold opacity-75">Cada quadrat és una setmana. Vermell: molts dies difícils.</p>
      </div>
    </Card>
  )
}

function Months({ r, foot }: { r: ReportData; foot: string }) {
  const rows = r.months.slice(-6)
  const max = Math.max(1, ...rows.map((m) => m.bad))
  const worst = rows.reduce((a, b) => (b.bad > a.bad ? b : a), rows[0])
  return (
    <Card tone={TONES[1]} kicker="Mes a mes" title={worst && worst.bad > 0 ? `El més difícil va ser ${MONTHS_LONG[Number(worst.month.slice(5)) - 1]}` : 'Mesos tranquils'} foot={foot}>
      <p className="text-caption text-muted">Dies difícils cada mes</p>
      <div className="mt-3 grid flex-1 grid-cols-6 items-end gap-2">
        {rows.map((m) => (
          <div key={m.month} className="flex h-full flex-col items-center justify-end gap-1.5">
            <span className="num text-title">{m.bad}</span>
            <span className={`w-full rounded-inner ${m === worst ? 'bg-danger' : 'bg-curve'}`} style={{ height: `${Math.max(4, (m.bad / max) * 100)}%` }} />
            <span className="text-caption font-bold text-muted">{MONTHS[Number(m.month.slice(5)) - 1]}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

function Triggers({ r, foot }: { r: ReportData; foot: string }) {
  return (
    <Card tone={TONES[2]} kicker="Què em fa mal" title={r.triggers.length ? 'El que més m’apaga' : 'Res no destaca encara'} foot={foot}>
      <ul className="grid min-w-0 gap-2">
        {r.triggers.slice(0, 3).map((t) => {
          const Icon = factorByKey[FEATURE_FACTOR[t.key]].icon
          const x = t.rate / Math.max(0.01, t.base)
          return (
            <li key={t.key} className="flex min-w-0 items-center gap-3 rounded-inner bg-surface p-2.5">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
                <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <Fit className="text-body font-bold">{featureLabel(t.key)}</Fit>
                <Fit className="text-caption text-muted">{Math.round(t.rate * 100)} % de dies difícils</Fit>
              </span>
              <span className="num shrink-0 text-title text-danger">×{n1(x)}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-auto pt-3 text-caption text-muted">×2 vol dir el doble de dies difícils que de costum.</p>
    </Card>
  )
}

function Versus({ r, foot }: { r: ReportData; foot: string }) {
  const rows = [...FEATURES].sort((a, b) => Math.abs(r.personal.weights[b]) - Math.abs(r.personal.weights[a])).slice(0, 3)
  const lim = Math.max(0.6, ...rows.flatMap((k) => [Math.abs(r.personal.weights[k]), Math.abs(r.population.weights[k])]))
  const x = (v: number) => `${50 + (v / lim) * 44}%`
  return (
    <Card tone={TONES[3]} kicker="Jo i la majoria" title="On m’assemblo i on no" foot={foot}>
      <div className="flex items-center gap-4 text-caption font-bold text-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-3.5 rounded-full border-[3px] border-muted" /> la majoria
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3.5 rounded-full bg-primary" /> jo
        </span>
      </div>
      <ul className="mt-3 grid min-h-0 flex-1 content-start gap-2">
        {rows.map((k: FeatureKey) => {
          const Icon = factorByKey[FEATURE_FACTOR[k]].icon
          const p = shownWeight(k, r.population.weights[k])
          const m = shownWeight(k, r.personal.weights[k])
          return (
            <li key={k} className="grid gap-1">
              <span className="flex items-center gap-2 truncate text-caption font-bold">
                <Icon size={16} strokeWidth={2.2} className="shrink-0 text-primary" aria-hidden="true" />
                {featureLabel(k)}
              </span>
              <span className="relative h-6" role="img" aria-label={`${featureLabel(k)}: majoria ${n1(p)}, jo ${n1(m)}`}>
                <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-track" />
                <span className="absolute inset-y-0 left-1/2 w-0.5 bg-tick" />
                <span className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-muted bg-surface" style={{ left: x(p) }} />
                <span className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" style={{ left: x(m) }} />
              </span>
            </li>
          )
        })}
      </ul>
      <p className="flex justify-between text-caption font-bold text-muted">
        <span>← m’ajuda</span>
        <span>em pesa →</span>
      </p>
    </Card>
  )
}

function Episodes({ r, foot }: { r: ReportData; foot: string }) {
  const long = [...r.relapses, ...r.long].sort((a, b) => b.start.localeCompare(a.start)).slice(0, 4)
  return (
    <Card tone={TONES[4]} kicker="Episodis" title={long.length ? 'Alguns van durar més d’un dia' : 'Cap símptoma de més d’un dia'} foot={foot}>
      <div className="grid grid-cols-2 gap-4">
        <Big value={r.episodes.length - r.relapses.length} label="episodis curts" />
        <Big value={r.relapses.length} label="brots" />
      </div>
      {long.length > 0 && (
        <ul className="mt-5 grid gap-2">
          {long.map((e) => (
            <li key={e.id ?? e.start} className="flex items-center gap-3 rounded-inner bg-surface px-3 py-2">
              <TriangleAlert size={22} strokeWidth={2.4} className="shrink-0 text-danger" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-body font-bold">{e.type === 'brot' ? 'Brot' : episodeLabel(e.type)}</span>
              <span className="num text-caption text-muted">{fmtShort(e.start.slice(0, 10))}</span>
              <span className="num w-14 text-right text-body font-bold">{episodeHours(e) >= 48 ? `${Math.round(episodeHours(e) / 24)} d` : `${Math.round(episodeHours(e))} h`}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto pt-3 text-caption text-muted">Més de 24 h pot ser un brot: cal que ho valori l’equip clínic.</p>
    </Card>
  )
}

function Ahead({ r, foot }: { r: ReportData; foot: string }) {
  const next = r.weeks.filter((w) => w.future)
  const max = Math.max(1, ...next.map((w) => w.value))
  const hard = next.reduce((a, b) => (b.value > a.value ? b : a), next[0])
  return (
    <Card tone={TONES[5]} kicker="Què ve" title={hard ? `Compte la setmana del ${fmtShort(hard.start)}` : 'Les pròximes setmanes'} foot={foot}>
      <p className="text-caption text-muted">Dies difícils esperats cada setmana</p>
      {r.accuracy !== undefined && (
        <p className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-good-soft px-3 py-1.5 text-caption font-bold text-good">
          <BadgeCheck size={16} strokeWidth={2.4} aria-hidden="true" />
          Ha encertat el {r.accuracy} % dels últims 60 dies
        </p>
      )}
      <div className="mt-3 grid flex-1 items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${next.length}, minmax(0, 1fr))` }}>
        {next.map((w) => (
          <span
            key={w.start}
            title={fmtShort(w.start)}
            className={`w-full rounded-[6px] ${w === hard ? 'bg-danger' : 'bg-curve'}`}
            style={{ height: `${Math.max(4, (w.value / max) * 100)}%`, opacity: w.forecast ? 1 : 0.45 }}
          />
        ))}
      </div>
      <p className="mt-2 flex justify-between text-caption font-bold text-muted">
        <span>{next[0] && fmtShort(next[0].start)}</span>
        <span>{next.length && fmtShort(next[next.length - 1].start)}</span>
      </p>
      <p className="mt-2 text-caption text-muted">Les barres clares fan servir el clima de l’any passat.</p>
    </Card>
  )
}

function Cost({ r, foot }: { r: ReportData; foot: string }) {
  const c = r.cost
  const waiting = c.waits.filter((w) => w.pending)
  return (
    <Card tone={TONES[6]} kicker="El cost que no es veu" title="He avançat mentre esperava" foot={foot}>
      <Big value={eur(c.advancedWhileWaiting)} label="de la meva butxaca, abans dels ajuts" />
      <div className="mt-auto grid grid-cols-2 gap-4">
        <Big value={eur(c.recovered)} label="m’han tornat" />
        <Big value={waiting.length ? `${Math.max(...waiting.map((w) => w.days))} d` : '–'} label="encara esperant" />
      </div>
    </Card>
  )
}

/** El full de compartir del sistema; si no n'hi ha, es descarrega. */
async function shareFile(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: 'Clariana' }).catch(() => {})
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

async function shareNode(node: HTMLElement, name: string) {
  const blob = await toBlob(node, { pixelRatio: 2, cacheBust: true })
  if (blob) await shareFile(new File([blob], `${name}.png`, { type: 'image/png' }))
}

export function ReportPage() {
  const nav = useNavigate()
  const prefs = usePrefs()
  const fullName = [prefs.name, prefs.surname].map((p) => p.trim()).filter(Boolean).join(' ')
  const r = useLiveQuery(() => loadReport(prefs), [prefs.sensitivity.join(), prefs.location.lat, prefs.location.lon])
  const rail = useRef<HTMLDivElement>(null)
  const slides = useRef<(HTMLDivElement | null)[]>([])
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState(false)
  // El document per al metge només existeix quan s'han triat les dates.
  const [picking, setPicking] = useState(false)
  const [job, setJob] = useState<ReportRange | null>(null)
  const doc = useLiveQuery(async () => (job ? { job, data: await loadReport(prefs, job) } : null), [job, prefs.sensitivity.join(), prefs.location.lat, prefs.location.lon])
  // El PDF acabat, amb l'adreça local per obrir-lo.
  const [pdf, setPdf] = useState<{ job: ReportRange; file: File; url: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = sheet.current?.querySelector<HTMLElement>('.doc')
    if (!doc || doc.job !== job || !node) return
    let live = true
    const filename = ['Informe detallat Clariana', fullName, job.from, job.to].filter(Boolean).join(' - ')
    makePdf(node, `${filename}.pdf`)
      .then((file) => live && setPdf({ job, file, url: URL.createObjectURL(file) }))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [doc, job, fullName])
  useEffect(() => {
    // Amb marge: qui l'ha obert en una altra pestanya encara l'està carregant.
    if (pdf) return () => void setTimeout(() => URL.revokeObjectURL(pdf.url), 60_000)
  }, [pdf])
  const ready = pdf && pdf.job === job ? pdf : null
  const generate = async (range: ReportRange) => {
    setPicking(false)
    if (!prefs.consents.doctor) await setConsent('doctor', true)
    setFailed(false)
    setJob(range)
  }
  useEffect(() => {
    // L'informe és un document per imprimir i compartir amb el metge: sempre en clar.
    // Atribut a part de `data-theme`, que es torna a aplicar cada cop que canvia una preferència.
    document.documentElement.dataset.forceLight = ''
    return () => {
      delete document.documentElement.dataset.forceLight
    }
  }, [])

  const foot = `${prefs.name || 'Clariana'} · ${r ? fmtShort(r.today) : ''}`
  const cards = r
    ? [
        { key: 'portada', el: <Cover r={r} name={fullName} condition={prefs.condition === 'ELA' ? 'ELA' : 'Esclerosi múltiple'} foot={foot} /> },
        { key: 'mesos', el: <Months r={r} foot={foot} /> },
        { key: 'factors', el: <Triggers r={r} foot={foot} /> },
        { key: 'majoria', el: <Versus r={r} foot={foot} /> },
        { key: 'episodis', el: <Episodes r={r} foot={foot} /> },
        { key: 'previsio', el: <Ahead r={r} foot={foot} /> },
        { key: 'cost', el: <Cost r={r} foot={foot} /> },
      ]
    : []

  const goTo = (i: number) => {
    const el = rail.current?.children[i] as HTMLElement | undefined
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }
  const onScroll = () => {
    const el = rail.current
    if (!el) return
    setAt(Math.round(el.scrollLeft / el.clientWidth))
  }
  // Compartir l'informe amb el metge és un consentiment explícit: només es registra si la persona l'accepta.
  const [pending, setPending] = useState(false)
  const doShare = async () => {
    const node = slides.current[at]
    if (!node) return
    setBusy(true)
    await shareNode(node, `clariana-${cards[at].key}`).catch(() => {})
    setBusy(false)
  }
  const askShare = () => {
    if (prefs.consents.doctor) return doShare()
    setPending(true)
  }
  const confirmDoctor = async () => {
    setPending(false)
    await setConsent('doctor', true)
    await doShare()
  }

  return (
    <main className="mx-auto max-w-[520px] pb-10">
      {/* El document es pinta fora de la vista només per fotografiar-lo. */}
      {doc && doc.job === job && !ready && (
        <div ref={sheet} aria-hidden="true" className="pointer-events-none fixed top-0 left-[-10000px]">
          <PrintReport r={doc.data} name={fullName} condition={prefs.condition} />
        </div>
      )}
      <RangePicker open={picking} consented={!!prefs.consents.doctor} onClose={() => setPicking(false)} onConfirm={generate} />
      <div>
        <Sheet open={!!job} title="Informe detallat" onClose={() => setJob(null)}>
          {ready ? (
            <div className="grid gap-3">
              <p className="text-body leading-snug">El PDF és a punt.</p>
              <a href={ready.url} target="_blank" rel="noopener" className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-white">
                <ExternalLink size={22} strokeWidth={2.4} aria-hidden="true" />
                Obre el PDF
              </a>
              <Button kind="secondary" icon={Share} onClick={() => void shareFile(ready.file)}>
                Desa o comparteix
              </Button>
            </div>
          ) : (
            <p className="text-body leading-snug" role="status">
              {failed ? 'No s’ha pogut crear el PDF. Tanca i torna-ho a provar.' : 'Preparant el PDF…'}
            </p>
          )}
        </Sheet>
        <Sheet open={pending} title="Compartir amb el metge?" onClose={() => setPending(false)}>
          <p className="text-body leading-snug">
            L’informe té els teus dies, episodis i despeses. No s’envia sol: tu decideixes si el comparteixes. Pots retirar aquest permís a Ajustos.
          </p>
          <div className="mt-5">
            <Button onClick={confirmDoctor} icon={Share}>
              Sí, ho accepto
            </Button>
          </div>
        </Sheet>
        <div className="flex h-[calc(88px+env(safe-area-inset-top))] items-center justify-between gap-2 px-5 pt-[calc(env(safe-area-inset-top)+20px)]">
          <button onClick={() => (history.length > 1 ? nav(-1) : nav('/'))} aria-label="Enrere" className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft">
            <ArrowLeft size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <h1 className="text-title">Informe detallat</h1>
          <button
            onClick={() => setPicking(true)}
            aria-label="Crea el PDF de l’informe"
            className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft"
          >
            <FileText size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>

        {!r ? (
          <p className="px-5 text-muted">Preparant les targetes…</p>
        ) : (
          <>
            <div ref={rail} onScroll={onScroll} className="rail flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 [scrollbar-width:none]" tabIndex={0} onKeyDown={(e) => {
              if (e.key === 'ArrowRight') goTo(Math.min(cards.length - 1, at + 1))
              if (e.key === 'ArrowLeft') goTo(Math.max(0, at - 1))
            }}>
              {cards.map((c, i) => (
                <div key={c.key} ref={(el) => void (slides.current[i] = el)} className="w-[calc(100%-0.5rem)] shrink-0 snap-center">
                  {c.el}
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
              {cards.map((c, i) => (
                <span key={c.key} className={`h-2 rounded-full transition-all ${i === at ? 'w-6 bg-primary' : 'w-2 bg-tick'}`} />
              ))}
            </div>

            <div className="mt-4 flex items-center gap-3 px-5">
              <RoundButton icon={ChevronLeft} label="Anterior" disabled={at === 0} onClick={() => goTo(at - 1)} />
              <button onClick={askShare} disabled={busy} aria-label="Comparteix aquesta targeta" className="flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-3 text-title font-bold text-surface disabled:bg-track disabled:text-muted">
                <Share size={22} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
                <Fit>{busy ? 'Preparant…' : 'Comparteix'}</Fit>
              </button>
              <RoundButton icon={ChevronRight} label="Següent" disabled={at === cards.length - 1} onClick={() => goTo(at + 1)} />
            </div>
            <p className="mt-4 px-5 text-center text-caption text-muted">Eina d’autoconeixement: no substitueix el diagnòstic.</p>
          </>
        )}
      </div>
    </main>
  )
}

function RoundButton({ icon: Icon, label, disabled, onClick }: { icon: LucideIcon; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} className="grid size-[min(3.5rem,56px)] shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft disabled:opacity-30">
      <Icon size={22} strokeWidth={2.4} aria-hidden="true" />
    </button>
  )
}
