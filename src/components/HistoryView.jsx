import { useMemo } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import DemoBadge from './DemoBadge'

function HistoryView() {
  const { moodEntries, deleteMoodEntry } = useHealthData()

  const sortedEntries = useMemo(() => {
    return [...moodEntries].sort((a, b) => b.id - a.id)
  }, [moodEntries])

  const groupedByDate = useMemo(() => {
    const grouped = {}
    sortedEntries.forEach(entry => {
      if (!grouped[entry.date]) {
        grouped[entry.date] = []
      }
      grouped[entry.date].push(entry)
    })
    return grouped
  }, [sortedEntries])

  return (
    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-lg p-4 sm:p-6 transition-colors">
      <h2 className="text-2xl font-semibold text-gray-800 dark:text-slate-100 mb-6">Mood History</h2>
      
      {Object.keys(groupedByDate).length === 0 ? (
        <p className="text-gray-500 dark:text-slate-400 text-center py-8">
          No history yet. Start logging your mood to see it here.
        </p>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByDate)
            .sort((a, b) => new Date(b[0]) - new Date(a[0]))
            .map(([date, entries]) => (
              <div key={date} className="border-b border-gray-200 dark:border-slate-700 pb-4 last:border-b-0">
                <h3 className="text-lg font-semibold text-gray-700 dark:text-slate-200 mb-3">{date}</h3>
                <div className="space-y-2">
                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex justify-between items-start gap-2 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors dark:bg-slate-700 dark:hover:bg-slate-600"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-gray-800 dark:text-slate-100">
                          Mood: {entry.mood}
                        </span>
                        {entry.isDemo && <DemoBadge />}
                        <span className="text-gray-500 text-sm ml-2 dark:text-slate-400">
                          • {entry.time}
                        </span>
                        {entry.note && (
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-slate-200">
                            {entry.note}
                          </p>
                        )}
                        {entry.tags?.length > 0 && (
                          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Mood tags">
                            {entry.tags.map((tag) => (
                              <li
                                key={tag}
                                className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200"
                              >
                                {tag}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          if (window.confirm('Delete this mood entry?')) {
                            deleteMoodEntry(entry.id)
                          }
                        }}
                        className="text-red-500 hover:text-red-700 font-medium text-sm ml-4 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                        title="Delete this entry"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

export default HistoryView
