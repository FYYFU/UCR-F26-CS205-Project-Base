import { useMemo, useState } from 'react'
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useHealthData } from '../context/HealthDataContext'
import { useTheme } from '../context/ThemeContext'
import { calculateCorrelations } from '../utils/correlations'
import { fromMilliliters } from '../utils/waterUtils'

function CorrelationChart({
  title,
  description,
  xLabel,
  data,
  tickFormatter,
  valueFormatter = tickFormatter,
  allowDecimals = true,
}) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const tickColor = isDark ? '#cbd5e1' : '#4b5563'
  const gridColor = isDark ? '#475569' : '#d1d5db'

  return (
    <section className="rounded-lg bg-white p-4 shadow-lg transition-colors dark:bg-slate-800 sm:p-6">
      <h2 className="text-xl font-semibold text-gray-800 dark:text-slate-100">{title}</h2>
      <p className="mb-3 text-sm text-gray-600 dark:text-slate-300">{description}</p>
      {!data.hasEnoughData ? (
        <p className="flex h-[280px] items-center justify-center text-sm text-gray-500 dark:text-slate-400">
          Not enough data yet: {data.days} paired {data.days === 1 ? 'day' : 'days'} recorded; at least 7 are needed.
        </p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-700 dark:text-slate-200">
            <span>Pearson r: <strong>{data.pearsonR === null ? '—' : data.pearsonR.toFixed(2)}</strong></span>
            <span>Paired days: <strong>{data.days}</strong></span>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <ScatterChart margin={{ top: 8, right: 16, bottom: 12, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis
                type="number"
                dataKey="x"
                name={xLabel}
                allowDecimals={allowDecimals}
                tick={{ fill: tickColor }}
                tickFormatter={tickFormatter}
                label={{ value: xLabel, position: 'insideBottom', offset: -8, fill: tickColor }}
              />
              <YAxis
                type="number"
                dataKey="y"
                name="Average mood"
                domain={[1, 5]}
                ticks={[1, 2, 3, 4, 5]}
                tick={{ fill: tickColor }}
                width={48}
                label={{ value: 'Average mood', angle: -90, position: 'insideLeft', fill: tickColor }}
              />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload
                  if (!active || !point) return null
                  return (
                    <div className="rounded border border-gray-300 bg-white p-2 text-sm text-gray-700 shadow dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                      <p>{point.date}</p>
                      <p>{xLabel}: {valueFormatter(point.x)}</p>
                      <p>Average mood: {point.y.toFixed(2)} / 5</p>
                    </div>
                  )
                }}
              />
              <Scatter
                name={xLabel}
                data={data.points}
                fill="var(--accent-chart-color)"
                fillOpacity={0.78}
              />
            </ScatterChart>
          </ResponsiveContainer>
          <p className="mt-2 text-sm text-gray-700 dark:text-slate-200">{data.summary}</p>
        </>
      )}
    </section>
  )
}

function InsightsDashboard() {
  const { moodEntries, sleepEntries, waterEntries, exerciseEntries } = useHealthData()
  const [includeDemo, setIncludeDemo] = useState(false)
  const insights = useMemo(() => calculateCorrelations({
    moodEntries,
    sleepEntries,
    waterEntries,
    exerciseEntries,
    includeDemo,
  }), [moodEntries, sleepEntries, waterEntries, exerciseEntries, includeDemo])
  const waterPoints = insights.water.points.map((point) => ({
    ...point,
    x: fromMilliliters(point.x, 'oz'),
  }))

  return (
    <div className="space-y-6">
      <section className="rounded-lg bg-white p-4 shadow-lg transition-colors dark:bg-slate-800 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-800 dark:text-slate-100">Insights</h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">
              Explore how recorded health habits relate to your daily average mood.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(event) => setIncludeDemo(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300 accent-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
            />
            Include simulated demo data
          </label>
        </div>
        <p className="mt-3 text-sm text-gray-500 dark:text-slate-400">
          {insights.overallMood === null
            ? 'Add mood entries to start exploring your data.'
            : `Overall average mood: ${insights.overallMood.toFixed(2)} / 5${includeDemo ? ' · Simulated demo data included' : ' · Simulated demo data excluded'}.`}
        </p>
        <p className="mt-2 text-sm text-gray-500 dark:text-slate-400">
          Demo entries are simulated, not personal records, and are excluded by default. Exercise dates without a workout log count as zero; sleep and water correlations use only days with matching records. Correlation shows association, not causation.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2" aria-label="Mood correlations">
        <CorrelationChart
          title="Sleep and mood"
          description="Sleep duration from the night before compared with that day’s average mood."
          xLabel="Previous-night sleep (hours)"
          tickFormatter={(value) => Number(value).toFixed(1)}
          data={insights.sleep}
        />
        <CorrelationChart
          title="Exercise and mood"
          description="Recorded exercise minutes compared with that day’s average mood."
          xLabel="Exercise (minutes)"
          tickFormatter={(value) => String(Math.round(value))}
          data={insights.exercise}
        />
        <CorrelationChart
          title="Water and mood"
          description="Daily logged water total compared with that day’s average mood (oz)."
          xLabel="Water (oz)"
          tickFormatter={(value) => String(Math.round(value))}
          valueFormatter={(value) => Number(value).toFixed(1)}
          allowDecimals={false}
          data={{ ...insights.water, points: waterPoints }}
        />
      </section>

      <section className="rounded-lg bg-white p-4 shadow-lg transition-colors dark:bg-slate-800 sm:p-6">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-slate-100">
          Mood by tag
        </h2>
        <p className="mb-4 mt-1 text-sm text-gray-600 dark:text-slate-300">
          Average mood for entries with each tag, compared with your overall average
          {insights.overallMood === null ? '.' : ` of ${insights.overallMood.toFixed(2)} / 5.`}
        </p>
        {insights.tags.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-slate-400">
            No tagged mood entries yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {insights.tags.map(({ tag, average, count, difference }) => (
              <article key={tag} className="rounded-lg bg-gray-50 p-4 dark:bg-slate-700">
                <h3 className="font-semibold text-gray-800 dark:text-slate-100">{tag}</h3>
                <p className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                  {average.toFixed(2)} / 5
                </p>
                <p className="text-sm text-gray-600 dark:text-slate-300">
                  {difference >= 0 ? '+' : ''}{difference.toFixed(2)} vs. overall · {count} {count === 1 ? 'entry' : 'entries'}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default InsightsDashboard
