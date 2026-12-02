import MoodTracker from '../modules/MoodTracker'
import DailyGraph from './DailyGraph'
import WeeklyGraph from './WeeklyGraph'

function DashboardTab() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MoodTracker />
        <DailyGraph />
        <WeeklyGraph />
      </div>
    </div>
  )
}

export default DashboardTab
