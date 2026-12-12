import { CalendarCheck, Share, SlidersHorizontal, Target } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useCallback, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { usePrefs } from '../core/prefs/prefs'
import { useWeatherSync } from '../core/sources/useWeatherSync'
import { ShareSheet } from '../features/share/ShareSheet'
import { HeaderSlotCtx } from './HeaderSlot'
import { QuickProvider } from './QuickContext'
import { RadialMenu } from './RadialMenu'

const roundBtn = 'grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft'

/** Barra inferior del prototip: blanca, cantonades de 28 px i dues pestanyes amb el + al mig. */
function BottomBar() {
  const tab = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-14 min-w-16 flex-col items-center justify-center gap-1 justify-self-center text-[13px] ${isActive ? 'font-bold text-primary' : 'font-semibold text-muted'}`
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl">
      <div className="grid h-[84px] grid-cols-[1fr_110px_1fr] items-center rounded-t-[28px] bg-surface pb-[env(safe-area-inset-bottom)] shadow-nav box-content">
        <NavLink to="/" end className={tab}>
          <Target size={26} strokeWidth={2.2} aria-hidden="true" />
          Pronòstic
        </NavLink>
        <div />
        <NavLink to="/diari" className={tab}>
          <CalendarCheck size={26} strokeWidth={2} aria-hidden="true" />
          Diari
        </NavLink>
      </div>
      <RadialMenu />
    </nav>
  )
}

export function Layout() {
  useWeatherSync()
  const { reduceMotion } = usePrefs()
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const closeShare = useCallback(() => setShareOpen(false), [])
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <HeaderSlotCtx.Provider value={slot}>
        <QuickProvider>
          <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
            <header className="sticky top-0 z-30 flex h-[calc(88px+env(safe-area-inset-top))] shrink-0 items-center justify-between gap-2.5 bg-bg px-5 pt-[calc(env(safe-area-inset-top)+20px)]">
              <Link to="/ajustos" aria-label="Configuració" className={roundBtn}>
                <SlidersHorizontal size={24} strokeWidth={2} aria-hidden="true" />
              </Link>
              <div ref={setSlot} className="flex min-w-0 flex-1 justify-center" />
              <button onClick={() => setShareOpen(true)} aria-label="Compartir" aria-haspopup="dialog" className={roundBtn}>
                <Share size={24} strokeWidth={2} aria-hidden="true" />
              </button>
            </header>
            <main className="flex-1 px-5 pb-[calc(84px+env(safe-area-inset-bottom)+48px)]">
              <Outlet />
            </main>
            <BottomBar />
            <ShareSheet open={shareOpen} onClose={closeShare} />
          </div>
        </QuickProvider>
      </HeaderSlotCtx.Provider>
    </MotionConfig>
  )
}
