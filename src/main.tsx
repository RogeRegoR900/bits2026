import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import './index.css'
import { Layout } from './app/Layout'
import { TodayPage } from './features/today/TodayPage'
import { CheckinPage } from './features/checkin/CheckinPage'
import { PredictionPage } from './features/prediction/PredictionPage'
import { CostsPage } from './features/costs/CostsPage'
import { ReportPage } from './features/report/ReportPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { PlannerPage } from './features/planner/PlannerPage'
import { applyPrefs } from './core/prefs/prefs'
import { SharedStatusPage } from './features/share/SharedStatusPage'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <TodayPage /> },
      { path: '/planifica', element: <PlannerPage /> },
      { path: '/diari', element: <CheckinPage /> },
      { path: '/registre', element: <Navigate to="/diari" replace /> },
      { path: '/prediccio', element: <PredictionPage /> },
      { path: '/costos', element: <CostsPage /> },
      { path: '/ajustos', element: <SettingsPage /> },
    ],
  },
  { path: '/informe', element: <ReportPage /> },
  { path: '/compartit', element: <SharedStatusPage /> },
])

applyPrefs()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
