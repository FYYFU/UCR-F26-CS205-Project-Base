import { useHealthData } from '../context/HealthDataContext'
import MoodTracker from '../modules/MoodTracker'
import DailyGraph from './DailyGraph'
import WeeklyGraph from './WeeklyGraph'
import { getDashboardSummary } from '../utils/streaks'

function formatAmount(value) {
  return Number(value.toFixed(1)).toLocaleString(undefined, { maximumFractionDigits: 1 })
}

function ProgressRow({ label, detail, percent, ariaLabel }) {
  return (
    <div>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-sm font-medium text-gray-700 dark:text-slate-200">{label}</h3>
        <p className="text-sm text-gray-600 dark:text-slate-300">{detail}</p>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700"
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(percent, 100)}
      >
        <div
          className="h-full rounded-full bg-indigo-600 transition-all"
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  )
}

function DashboardTab() {
  const data = useHealthData()
  const summary = getDashboardSummary(data)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          className="rounded-lg bg-white p-4 shadow-lg transition-colors dark:bg-slate-800 sm:p-6"
          aria-labelledby="today-progress-title"
        >
          <div className="mb-4">
            <h2 id="today-progress-title" className="text-xl font-semibold text-gray-800 dark:text-slate-100">
              Today
            </h2>
            <p className="text-sm text-gray-500 dark:text-slate-400">
              {new Date(`${summary.today}T00:00:00`).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium text-gray-700 dark:text-slate-200">Mood</h3>
              <p className="text-sm text-gray-600 dark:text-slate-300">
                {summary.moodLogged ? 'Logged' : 'Not logged'}
              </p>
            </div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium text-gray-700 dark:text-slate-200">Last night&apos;s sleep</h3>
              <p className="text-sm text-gray-600 dark:text-slate-300">
                {summary.sleep ? `${formatAmount(summary.sleep.durationHours)} hours` : 'Not logged'}
              </p>
            </div>
            <ProgressRow
              label="Water"
              detail={`${formatAmount(summary.water.amount)} / ${formatAmount(summary.water.goal)} ${summary.water.unit}`}
              percent={summary.water.percent}
              ariaLabel="Today's water goal progress"
            />
            <ProgressRow
              label="Exercise"
              detail={`${summary.exercise.minutes} / ${formatAmount(summary.exercise.goal)} min`}
              percent={summary.exercise.percent}
              ariaLabel="Today's exercise progress toward daily share of weekly goal"
            />
          </div>
        </section>

        <section
          className="rounded-lg bg-white p-4 shadow-lg transition-colors dark:bg-slate-800 sm:p-6"
          aria-labelledby="streaks-title"
        >
          <h2 id="streaks-title" className="mb-4 text-xl font-semibold text-gray-800 dark:text-slate-100">
            Streaks
          </h2>
          <div className="space-y-3">
            {summary.streaks.map(({ label, current, longest }) => (
              <div
                key={label}
                className="flex flex-col gap-1 rounded-lg bg-gray-50 px-3 py-2 dark:bg-slate-700 sm:flex-row sm:items-center sm:justify-between"
              >
                <h3 className="font-medium text-gray-700 dark:text-slate-200">{label}</h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600 dark:text-slate-300 sm:justify-end">
                  <span>{current} day{current === 1 ? '' : 's'} current</span>
                  <span className="text-gray-400 dark:text-slate-500" aria-hidden="true">·</span>
                  <span>{longest} longest</span>
                  {current > 0 && current === longest && (
                    <span className="font-medium text-indigo-700 dark:text-indigo-300">Personal best!</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MoodTracker />
        <DailyGraph />
        <WeeklyGraph />
      </div>
    </div>
  )
}

export default DashboardTab
