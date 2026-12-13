import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import './index.css'
// Abans de res: captura el diàleg d'instal·lació de Chrome, que només arriba un cop.
import './core/pwa/useInstall'
import { setRegistration } from './core/pwa/update'
import { Layout } from './app/Layout'
import { ErrorPage } from './app/ErrorPage'
import { TodayPage } from './features/today/TodayPage'
import { DiaryPage } from './features/diary/DiaryPage'
import { CostsPage } from './features/costs/CostsPage'
import { ReportPage } from './features/report/ReportPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { applyPrefs } from './core/prefs/prefs'
import { SharedStatusPage } from './features/share/SharedStatusPage'
import { registerSW } from 'virtual:pwa-register'
import { Gate } from './app/Gate'
import { PanelPage } from './features/panel/PanelPage'
import { WelcomeGate } from './features/welcome/Welcome'
import { NotifyScheduler } from './core/notify/scheduler'
import { AutoLocation } from './core/sources/location'

const router = createBrowserRouter([
  {
    errorElement: <ErrorPage />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: '/', element: <TodayPage /> },
          { path: '/diari', element: <DiaryPage /> },
          { path: '/registre', element: <Navigate to="/diari" replace /> },
          { path: '/prediccio', element: <Navigate to="/" replace /> },
          { path: '/costos', element: <CostsPage /> },
          { path: '/ajustos', element: <SettingsPage /> },
        ],
      },
      { path: '/informe', element: <ReportPage /> },
      { path: '/compartit', element: <SharedStatusPage /> },
      { path: '/panell', element: <PanelPage /> },
      { path: '*', element: <ErrorPage /> },
    ],
  },
])

applyPrefs()

// Actualització automàtica de la PWA: en publicar una versió nova, el service
// worker la descarrega i la pàgina es recarrega sola. Es comprova en tornar a
// obrir l'app (quan torna a primer pla) i cada hora si està oberta.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    setRegistration(reg)
    if (!reg) return
    const check = () => {
      if (navigator.onLine) reg.update()
    }
    setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check()
    })
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Gate>
      <WelcomeGate>
        <NotifyScheduler />
        <AutoLocation />
        <RouterProvider router={router} />
      </WelcomeGate>
    </Gate>
  </StrictMode>,
)
