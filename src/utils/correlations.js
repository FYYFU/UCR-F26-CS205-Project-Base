import { getMoodDateKey } from './moodCalendar'

const MINIMUM_PAIRED_DAYS = 7

function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year
    && date.getMonth() === month - 1
    && date.getDate() === day
}

function getPreviousDateKey(dateKey) {
  const date = new Date(`${dateKey}T12:00:00`)
  date.setDate(date.getDate() - 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function average(sum, count) {
  return count ? sum / count : null
}

function makeMoodDays(moodEntries, includeDemo) {
  const days = new Map()
  const validEntries = []

  ;(Array.isArray(moodEntries) ? moodEntries : []).forEach((entry) => {
    if (!entry || (!includeDemo && entry.isDemo === true)) return
    const date = getMoodDateKey(entry)
    const mood = Number(entry.mood)
    if (!date || !Number.isInteger(mood) || mood < 1 || mood > 5) return

    const day = days.get(date) || { sum: 0, count: 0 }
    day.sum += mood
    day.count += 1
    days.set(date, day)
    validEntries.push({ entry, mood })
  })

  const averages = new Map(
    [...days].map(([date, day]) => [date, day.sum / day.count]),
  )
  return { averages, validEntries }
}

function pearsonCorrelation(points) {
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length
  let covariance = 0
  let varianceX = 0
  let varianceY = 0

  points.forEach(({ x, y }) => {
    const differenceX = x - meanX
    const differenceY = y - meanY
    covariance += differenceX * differenceY
    varianceX += differenceX ** 2
    varianceY += differenceY ** 2
  })

  const denominator = Math.sqrt(varianceX * varianceY)
  return denominator === 0 ? null : covariance / denominator
}

function getDifferenceSummary(points, predicate, higherLabel, lowerLabel) {
  const higher = points.filter((point) => predicate(point.x))
  const lower = points.filter((point) => !predicate(point.x))
  if (!higher.length || !lower.length) {
    return `Not enough variation to compare ${higherLabel.toLowerCase()} and ${lowerLabel.toLowerCase()} days yet.`
  }

  const higherAverage = higher.reduce((sum, point) => sum + point.y, 0) / higher.length
  const lowerAverage = lower.reduce((sum, point) => sum + point.y, 0) / lower.length
  const difference = Math.abs(higherAverage - lowerAverage).toFixed(1)
  const direction = higherAverage >= lowerAverage ? 'higher' : 'lower'
  return `On ${higherLabel.toLowerCase()}, your mood averaged ${difference} ${direction} than on ${lowerLabel.toLowerCase()}.`
}

function makeCorrelation(points, summary) {
  return {
    points,
    days: points.length,
    pearsonR: points.length >= MINIMUM_PAIRED_DAYS ? pearsonCorrelation(points) : null,
    summary: points.length >= MINIMUM_PAIRED_DAYS ? summary(points) : null,
    hasEnoughData: points.length >= MINIMUM_PAIRED_DAYS,
  }
}

function aggregateByDate(entries, includeDemo, getValue) {
  const values = new Map()
  ;(Array.isArray(entries) ? entries : []).forEach((entry) => {
    if (!entry || (!includeDemo && entry.isDemo === true) || !isValidDateKey(entry.date)) return
    const value = getValue(entry)
    if (!Number.isFinite(value) || value <= 0) return
    values.set(entry.date, (values.get(entry.date) || 0) + value)
  })
  return values
}

function makeTags(validEntries, overallMood) {
  const tags = new Map()
  validEntries.forEach(({ entry, mood }) => {
    if (!Array.isArray(entry.tags)) return
    entry.tags.forEach((tag) => {
      if (typeof tag !== 'string' || !tag.trim()) return
      const current = tags.get(tag) || { sum: 0, count: 0 }
      current.sum += mood
      current.count += 1
      tags.set(tag, current)
    })
  })

  return [...tags]
    .map(([tag, value]) => ({
      tag,
      average: value.sum / value.count,
      count: value.count,
      difference: value.sum / value.count - overallMood,
    }))
    .sort((first, second) => second.count - first.count || first.tag.localeCompare(second.tag))
}

export function calculateCorrelations({
  moodEntries = [],
  sleepEntries = [],
  waterEntries = [],
  exerciseEntries = [],
  includeDemo = true,
} = {}) {
  const { averages: moodByDate, validEntries } = makeMoodDays(moodEntries, includeDemo)
  const overallMood = validEntries.length
    ? validEntries.reduce((sum, item) => sum + item.mood, 0) / validEntries.length
    : null
  const sleepByDate = aggregateByDate(
    sleepEntries,
    includeDemo,
    (entry) => Number(entry.durationHours),
  )
  const waterByDate = aggregateByDate(
    waterEntries,
    includeDemo,
    (entry) => Number(entry.amountMl),
  )
  const exerciseByDate = aggregateByDate(
    exerciseEntries,
    includeDemo,
    (entry) => Number(entry.durationMinutes),
  )

  const sleepPoints = []
  const exercisePoints = []
  const waterPoints = []
  moodByDate.forEach((mood, date) => {
    const previousNightSleep = sleepByDate.get(getPreviousDateKey(date))
    if (previousNightSleep !== undefined) {
      sleepPoints.push({ x: previousNightSleep, y: mood, date })
    }

    exercisePoints.push({ x: exerciseByDate.get(date) || 0, y: mood, date })
    const water = waterByDate.get(date)
    if (water !== undefined) waterPoints.push({ x: water, y: mood, date })
  })

  return {
    overallMood,
    sleep: makeCorrelation(
      sleepPoints,
      (points) => getDifferenceSummary(
        points,
        (hours) => hours >= 7,
        'days after 7+ hours of sleep',
        'days after less than 7 hours of sleep',
      ),
    ),
    exercise: makeCorrelation(
      exercisePoints,
      (points) => getDifferenceSummary(
        points,
        (minutes) => minutes > 0,
        'exercise days',
        'days without recorded exercise',
      ),
    ),
    water: makeCorrelation(
      waterPoints,
      (points) => {
        const sorted = points.map((point) => point.x).sort((a, b) => a - b)
        const midpoint = sorted[Math.floor(sorted.length / 2)]
        return getDifferenceSummary(
          points,
          (amount) => amount >= midpoint,
          'higher-water days',
          'lower-water days',
        )
      },
    ),
    tags: overallMood === null ? [] : makeTags(validEntries, overallMood),
  }
}
