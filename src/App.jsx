import { lazy, Suspense, useState } from 'react'
import { HealthDataProvider } from './context/HealthDataContext'
import ThemeSettings from './components/ThemeSettings'
import { ThemeProvider } from './context/ThemeContext'
import { useHealthData } from './context/HealthDataContext'

const tabs = [
  { id: 'dashboard', label: 'Dashboard', component: lazy(() => import('./components/DashboardTab')) },
  { id: 'history', label: 'History', component: lazy(() => import('./components/HistoryView')) },
  { id: 'calendar', label: 'Mood Calendar', component: lazy(() => import('./modules/MoodCalendar')) },
  { id: 'statistics', label: 'Statistics', component: lazy(() => import('./modules/StatisticsDashboard')) },
  { id: 'insights', label: 'Insights', component: lazy(() => import('./modules/InsightsDashboard')) },
  { id: 'sleep', label: 'Sleep', component: lazy(() => import('./modules/SleepTracker')) },
  { id: 'water', label: 'Water', component: lazy(() => import('./modules/WaterTracker')) },
  { id: 'exercise', label: 'Exercise', component: lazy(() => import('./modules/ExerciseTracker')) },
  { id: 'data', label: 'Data Management', component: lazy(() => import('./components/FileManager')) },
]

function AppContent() {
  return (
    <HealthDataProvider>
      <AppView />
    </HealthDataProvider>
  )
}

function AppView() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const ActiveTab = tabs.find((tab) => tab.id === activeTab)?.component
  const { storageFailed } = useHealthData()

  return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-indigo-100 transition-colors dark:from-slate-950 dark:to-slate-900">
        <div className="container mx-auto px-4 py-6 sm:py-8 max-w-7xl">
          {storageFailed && (
            <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200" role="alert">
              Your data could not be saved to browser storage. Export a JSON backup before leaving this page.
            </p>
          )}
          <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-800 dark:text-slate-100 mb-2">
                Health Tracking App
              </h1>
              <p className="text-gray-600 dark:text-slate-300">
                Track your mood, sleep, water, and exercise over time
              </p>
            </div>
            <ThemeSettings />
          </header>

          <div className="mb-6 border-b border-gray-200 dark:border-slate-700">
            <nav className="flex space-x-4 sm:space-x-8 overflow-x-auto" aria-label="Main navigation">
              {tabs.map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm ${
                    activeTab === id
                      ? 'border-indigo-500 text-indigo-600 dark:border-indigo-400 dark:text-indigo-300'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <Suspense fallback={null}>
            {ActiveTab && <ActiveTab />}
          </Suspense>
        </div>
      </div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  )
}

export default App
