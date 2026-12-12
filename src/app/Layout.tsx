import { CalendarCheck, SlidersHorizontal, Target } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { usePrefs, useTargetScale } from '../core/prefs/prefs'
import { useWeatherSync } from '../core/sources/useWeatherSync'
import { HEADER_BTN, HeaderSlotCtx } from './HeaderSlot'
import { QuickProvider } from './QuickContext'
import { RadialMenu } from './RadialMenu'
import { ReadAloudButton } from '../ui/ReadAloud'

/** Barra inferior del prototip: blanca, cantonades de 28 px i dues pestanyes amb el + al mig. */
function BottomBar() {
  const k = useTargetScale()
  const icon = Math.round(28 * k)
  // Costos és una vista del Diari: la pestanya hi continua activa.
  const inDiary = /^\/(diari|costos)/.test(useLocation().pathname)
  const tab = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-14 min-w-16 flex-col items-center justify-center gap-1 justify-self-center text-micro ${isActive ? 'font-bold text-primary' : 'font-semibold text-muted'}`
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl">
      <div style={{ height: 84 * k, gridTemplateColumns: `1fr ${110 * k}px 1fr` }} className="grid items-center rounded-t-[28px] bg-surface pb-[env(safe-area-inset-bottom)] shadow-nav box-content">
        <NavLink to="/" end className={tab}>
          <Target size={icon} strokeWidth={2.2} aria-hidden="true" />
          Pronòstic
        </NavLink>
        <div />
        <Link to="/diari" aria-current={inDiary ? 'page' : undefined} className={tab({ isActive: inDiary })}>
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
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <HeaderSlotCtx.Provider value={slots}>
        <QuickProvider>
          <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
            <header className="sticky top-0 z-30 flex h-[calc(88px+env(safe-area-inset-top))] shrink-0 items-center justify-between gap-2.5 bg-bg px-5 pt-[calc(env(safe-area-inset-top)+20px)]">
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
              <div ref={setCenter} data-read="title" className="flex min-w-0 flex-1 justify-center" />
              {/* Compartir només surt al Pronòstic; el buit manté el selector centrat. */}
              <div ref={setRight} className="flex size-12 shrink-0 justify-end" />
            </header>
            <main className="flex-1 px-5" style={{ paddingBottom: `calc(${(84 + 48) * k}px + env(safe-area-inset-bottom))` }}>
              <Outlet />
            </main>
            <BottomBar />
          </div>
        </QuickProvider>
      </HeaderSlotCtx.Provider>
    </MotionConfig>
  )
}
