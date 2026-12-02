import { getExerciseDateString, isValidExerciseDate } from './exerciseUtils'
import { getMoodDateKey } from './moodCalendar'
import { getLocalDateString } from './sleepHelpers'
import { fromMilliliters, isValidDateString, toMilliliters } from './waterUtils'

function shiftDateKey(dateKey, offset) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + offset)
  return getExerciseDateString(date)
}

export function getStreakStats(dateKeys, today) {
  const dates = new Set(dateKeys.filter((dateKey) => (
    isValidDateString(dateKey) && dateKey <= today
  )))
  const sortedDates = [...dates].sort()

  let longest = 0
  let run = 0
  let previousDate = null
  sortedDates.forEach((dateKey) => {
    run = previousDate && shiftDateKey(previousDate, 1) === dateKey ? run + 1 : 1
    longest = Math.max(longest, run)
    previousDate = dateKey
  })

  let current = 0
  let dateToCheck = dates.has(today) ? today : shiftDateKey(today, -1)
  while (dates.has(dateToCheck)) {
    current += 1
    dateToCheck = shiftDateKey(dateToCheck, -1)
  }

  return { current, longest }
}

export function getDashboardSummary({
  moodEntries,
  sleepEntries,
  waterEntries,
  waterGoal,
  exerciseEntries,
  exerciseGoalMinutes,
}, date = new Date()) {
  const today = getExerciseDateString(date)
  const yesterday = getLocalDateString(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1))
  const moodDates = moodEntries.map(getMoodDateKey).filter(Boolean)

  const waterGoalMl = toMilliliters(waterGoal.amount, waterGoal.unit)
  const waterByDate = new Map()
  waterEntries.forEach((entry) => {
    if (!isValidDateString(entry.date)) return
    const amountMl = Number.isFinite(entry.amountMl)
      ? entry.amountMl
      : toMilliliters(entry.amount, entry.unit)
    waterByDate.set(entry.date, (waterByDate.get(entry.date) || 0) + amountMl)
  })

  const exerciseByDate = new Map()
  exerciseEntries.forEach((entry) => {
    if (!isValidExerciseDate(entry.date)) return
    exerciseByDate.set(
      entry.date,
      (exerciseByDate.get(entry.date) || 0) + entry.durationMinutes,
    )
  })

  const sleep = sleepEntries.find((entry) => entry.date === yesterday) || null
  const waterTodayMl = waterByDate.get(today) || 0
  const exerciseTodayMinutes = exerciseByDate.get(today) || 0
  const dailyExerciseGoal = Math.round(exerciseGoalMinutes / 7)
  const moodStreak = getStreakStats(moodDates, today)
  const waterStreak = getStreakStats(
    [...waterByDate.entries()]
      .filter(([, amountMl]) => amountMl >= waterGoalMl)
      .map(([dateKey]) => dateKey),
    today,
  )
  const exerciseStreak = getStreakStats(
    [...exerciseByDate.entries()]
      .filter(([, minutes]) => minutes > 0)
      .map(([dateKey]) => dateKey),
    today,
  )

  return {
    today,
    moodLogged: moodDates.includes(today),
    sleep,
    water: {
      amount: fromMilliliters(waterTodayMl, waterGoal.unit),
      goal: waterGoal.amount,
      unit: waterGoal.unit,
      percent: waterGoalMl > 0 ? (waterTodayMl / waterGoalMl) * 100 : 0,
    },
    exercise: {
      minutes: exerciseTodayMinutes,
      goal: dailyExerciseGoal,
      percent: dailyExerciseGoal > 0 ? (exerciseTodayMinutes / dailyExerciseGoal) * 100 : 0,
    },
    streaks: [
      { label: 'Mood logged', ...moodStreak },
      { label: 'Water goal met', ...waterStreak },
      { label: 'Exercise days', ...exerciseStreak },
    ],
  }
}
