import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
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
  const api = useMemo(() => ({ open }), [open])
  return (
    <QuickCtx.Provider value={api}>
      {children}
      <QuickSheet state={state} date={date} onClose={close} onOpen={open} />
    </QuickCtx.Provider>
  )
}
