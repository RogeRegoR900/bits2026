import { NavLink, Outlet } from 'react-router'
import { useWeatherSync } from '../core/sources/useWeatherSync'

const NAV = [
  { to: '/', label: 'Avui' },
  { to: '/planifica', label: 'Demà' },
  { to: '/prediccio', label: "Què m'afecta" },
  { to: '/registre', label: 'Registre' },
  { to: '/costos', label: 'Costos' },
  { to: '/ajustos', label: 'Ajustos' },
]

export function Layout() {
  useWeatherSync()
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <main className="flex-1 p-5 pb-28">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-gray-200 bg-white/90 backdrop-blur pb-[env(safe-area-inset-bottom)] dark:border-gray-800 dark:bg-gray-950/90">
        <ul className="mx-auto flex max-w-xl">
          {NAV.map((n) => (
            <li key={n.to} className="flex-1">
              <NavLink
                to={n.to}
                end
                className={({ isActive }) =>
                  `flex min-h-14 items-center justify-center text-sm ${isActive ? 'font-semibold' : 'text-gray-500'}`
                }
              >
                {n.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
