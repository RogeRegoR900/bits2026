import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { markAsked, shouldAsk } from '../core/diary/ask'
import { localDay } from '../core/diary/day'
import { type SheetState } from '../features/checkin/hub'
import { QuickSheet } from '../features/checkin/QuickSheets'
import { releaseSaved } from '../ui/savedDay'

interface QuickApi {
  open: (state: SheetState, date?: string) => void
}

const QuickCtx = createContext<QuickApi>({ open: () => {} })
export const useQuick = () => useContext(QuickCtx)

/** Una sola fulla d'anotació per a tota l'app: la fa servir el botó + i també el diari (dies passats). */
export function QuickProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SheetState | null>(null)
  const [date, setDate] = useState(localDay())
  const open = useCallback((s: SheetState, d?: string) => {
    setDate(d ?? localDay())
    setState(s)
  }, [])
  const close = useCallback(() => {
    setState(null)
    releaseSaved()
  }, [])
  // En entrar (o en tornar-hi), si fa més de 2 h que no dius com estàs, t'ho demana. Es pot ometre.
  useEffect(() => {
    let alive = true
    const ask = async () => {
      if (document.visibilityState !== 'visible' || !(await shouldAsk()) || !alive) return
      setState((s) => {
        if (s) return s // ja estàs anotant una altra cosa
        markAsked()
        setDate(localDay())
        return { kind: 'hub', asked: true }
      })
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', ask)
    }
  }, [])
  const api = useMemo(() => ({ open }), [open])
  return (
    <QuickCtx.Provider value={api}>
      {children}
      <QuickSheet state={state} date={date} onClose={close} onOpen={open} />
    </QuickCtx.Provider>
  )
}
