import { CalendarCheck, SlidersHorizontal, Target } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useLayoutEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { usePrefs, useTargetScale } from '../core/prefs/prefs'
import { useWeatherSync } from '../core/sources/useWeatherSync'
import { HEADER_BTN, HeaderSlotCtx } from './HeaderSlot'
import { QuickProvider } from './QuickContext'
import { RadialMenu } from './RadialMenu'
import { ReadAloudButton } from '../ui/ReadAloud'
import { Tour } from '../features/tutorial/TourOverlay'

/**
 * true quan el selector del mig no hi cap entre els dos botons rodons (text o botons grans, mòbils
 * estrets): llavors passa a una segona línia en lloc de trepitjar-los. Es mesura, així val per a
 * qualsevol lletra i mida.
 */
function useStacked(header: HTMLElement | null, center: HTMLElement | null, side: HTMLElement | null) {
  const [stacked, setStacked] = useState(false)
  useLayoutEffect(() => {
    if (!header || !center || !side) return
    const check = () => {
      const child = center.firstElementChild as HTMLElement | null
      const s = getComputedStyle(header)
      // Entre el selector i cada botó n'hi ha prou amb mig espai.
      const free = header.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - 2 * side.offsetWidth - parseFloat(s.columnGap)
      setStacked(!!child && child.offsetWidth > free)
    }
    const ro = new ResizeObserver(check)
    // El contingut del mig arriba per un portal i canvia amb la pantalla: cal tornar-lo a observar.
    const watch = () => {
      ro.disconnect()
      ro.observe(header)
      if (center.firstElementChild) ro.observe(center.firstElementChild)
      check()
    }
    const mo = new MutationObserver(watch)
    mo.observe(center, { childList: true })
    watch()
    return () => (ro.disconnect(), mo.disconnect())
  }, [header, center, side])
  return stacked
}

/** Barra inferior del prototip: blanca, cantonades de 28 px i dues pestanyes amb el + al mig. */
function BottomBar() {
  const k = useTargetScale()
  const icon = Math.round(28 * k)
  // Costos és una vista del Diari: la pestanya hi continua activa.
  const inDiary = /^\/(diari|costos)/.test(useLocation().pathname)
  const tab = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-14 min-w-[min(4rem,100%)] max-w-full flex-col items-center justify-center gap-1 justify-self-center rounded-inner text-micro ${isActive ? 'font-bold text-primary' : 'font-semibold text-muted'}`
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl">
      <div style={{ height: 84 * k, gridTemplateColumns: `minmax(0, 1fr) clamp(${90 * k}px, 100% - 13.5rem, ${110 * k}px) minmax(0, 1fr)` }} className="grid items-center rounded-t-[28px] bg-surface pb-[env(safe-area-inset-bottom)] shadow-nav box-content">
        <NavLink to="/" end data-tour="forecast" className={tab}>
          <Target size={icon} strokeWidth={2.2} aria-hidden="true" />
          Pronòstic
        </NavLink>
        <div />
        <Link to="/diari" data-tour="diary" aria-current={inDiary ? 'page' : undefined} className={tab({ isActive: inDiary })}>
          <CalendarCheck size={icon} strokeWidth={2} aria-hidden="true" />
          Diari
        </Link>
      </div>
      <RadialMenu />
      {/* Llegeix en veu alta (si està activat): a sobre de la barra, a la dreta. */}
      <ReadAloudButton className="absolute -top-16 right-5" />
    </nav>
  )
}

export function Layout() {
  useWeatherSync()
  const { reduceMotion } = usePrefs()
  const k = useTargetScale()
  const loc = useLocation()
  const nav = useNavigate()
  const inSettings = loc.pathname.startsWith('/ajustos')
  const [center, setCenter] = useState<HTMLElement | null>(null)
  const [right, setRight] = useState<HTMLElement | null>(null)
  const slots = useMemo(() => ({ center, right }), [center, right])
  const [header, setHeader] = useState<HTMLElement | null>(null)
  const stacked = useStacked(header, center, right)
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <HeaderSlotCtx.Provider value={slots}>
        <QuickProvider>
          {/* L'etiqueta de l'hora del gràfic pot sortir per la vora: es talla aquí i la pàgina no llisca de costat. */}
          <div className="mx-auto flex min-h-dvh max-w-xl flex-col overflow-x-clip">
            <header ref={setHeader} className={`sticky top-0 z-30 flex shrink-0 items-center justify-between gap-x-2.5 gap-y-2 bg-bg px-5 pt-[calc(env(safe-area-inset-top)+20px)] ${stacked ? 'flex-wrap pb-2' : 'h-[calc(88px+env(safe-area-inset-top))]'}`}>
              {/* Ajustos: si ja hi ets, el mateix botó en surt (torna on eres). */}
              {inSettings ? (
                <button onClick={() => (loc.key !== 'default' ? nav(-1) : nav('/'))} aria-label="Tanca els ajustos" className={`${HEADER_BTN} !bg-ink !text-surface`}>
                  <SlidersHorizontal size={Math.round(22 * k)} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : (
                <Link to="/ajustos" aria-label="Ajustos" className={HEADER_BTN}>
                  <SlidersHorizontal size={Math.round(22 * k)} strokeWidth={2} aria-hidden="true" />
                </Link>
              )}
              <div ref={setCenter} data-read="title" className={`flex min-w-0 justify-center ${stacked ? 'order-last basis-full [&_[role=tablist]]:w-full [&_[role=tablist]]:flex-wrap [&_[role=tab]]:flex-auto' : 'flex-1'}`} />
              {/* Compartir només surt al Pronòstic; el buit manté el selector centrat. */}
              <div ref={setRight} className="flex size-12 shrink-0 justify-end" />
            </header>
            <main className="flex-1 px-5" style={{ paddingBottom: `calc(${(84 + 48) * k}px + env(safe-area-inset-bottom))` }}>
              <Outlet />
            </main>
            <BottomBar />
            <Tour />
          </div>
        </QuickProvider>
      </HeaderSlotCtx.Provider>
    </MotionConfig>
  )
}
