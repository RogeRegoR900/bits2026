import { useNavigate } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { HeaderTabs } from '../../ui/HeaderTabs'

/** Costos viu dins del Diari: es canvia d'un a l'altre des de la capçalera. */
export function DiaryTabs({ at }: { at: 'diari' | 'costos' }) {
  const nav = useNavigate()
  return (
    <HeaderCenter>
      {/* Un sol element: la capçalera el mesura per saber si hi cap entre els dos botons. */}
      <div className="relative">
      <h1 className="sr-only">{at === 'diari' ? 'Diari' : 'Costos'}</h1>
      <HeaderTabs
        label="Diari i costos"
        tabs={[
          { key: 'diari', label: 'Diari' },
          { key: 'costos', label: 'Costos' },
        ]}
        value={at}
        onPick={(k) => k !== at && nav(`/${k}`, { replace: true })}
      />
      </div>
    </HeaderCenter>
  )
}
