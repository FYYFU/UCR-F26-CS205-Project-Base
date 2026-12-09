import { getMoodDateKey } from './moodCalendar'
import { calculateSleepDuration } from './sleepHelpers'
import {
  DEFAULT_WATER_GOAL,
  fromMilliliters,
  toMilliliters,
} from './waterUtils'
import { MOOD_TAGS } from './moodHelpers'

const ALLOWED_RANGES = [7, 30, 60, 90]
const MOOD_RATINGS = [1, 2, 3, 4, 5]
const EXERCISE_TYPES = ['Running', 'Walking', 'Cycling', 'Strength training', 'Swimming', 'Other']

function createRandom(seed) {
  let state = 0
  for (let index = 0; index < seed.length; index += 1) {
    state = (state * 31 + seed.charCodeAt(index)) >>> 0
  }
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function padTime(value) {
  return String(value).padStart(2, '0')
}

function createDate(year, month, day, hour, minute) {
  return new Date(year, month, day, hour, minute)
}

function toMoodDateString(date) {
  return date.toLocaleDateString('en-US', {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
  })
}

export function createDemoData(days, existingData, today = new Date()) {
  if (!ALLOWED_RANGES.includes(days)) {
    throw new RangeError('Demo data range must be 7, 30, 60, or 90 days.')
  }

  const generated = {
    moodEntries: [],
    sleepEntries: [],
    waterEntries: [],
    exerciseEntries: [],
  }
  const usedIds = new Set([
    ...existingData.moodEntries,
    ...existingData.sleepEntries,
    ...existingData.waterEntries,
    ...existingData.exerciseEntries,
  ].map((entry) => String(entry?.id)))
  let nextId = Date.now()
  const createId = () => {
    while (usedIds.has(String(nextId))) {
      nextId += 1
    }
    const id = nextId
    usedIds.add(String(id))
    nextId += 1
    return id
  }

  const currentDay = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const waterGoal = existingData.waterGoal || DEFAULT_WATER_GOAL
  const waterGoalOunces = fromMilliliters(
    toMilliliters(waterGoal.amount, waterGoal.unit),
    'oz',
  )
  for (let daysAgo = days; daysAgo >= 1; daysAgo -= 1) {
    const date = new Date(currentDay)
    date.setDate(currentDay.getDate() - daysAgo)
    const year = date.getFullYear()
    const month = date.getMonth()
    const day = date.getDate()
    const dateKey = `${year}-${padTime(month + 1)}-${padTime(day)}`
    const dateText = toMoodDateString(date)
    const random = createRandom(`${dateKey}-health-demo`)
    const moodRandom = createRandom(`${dateKey}-health-demo-mood`)
    const moodTrend = Math.sin(daysAgo / 5) * 0.8 + Math.cos(daysAgo / 13) * 0.4

    if (!existingData.moodEntries.some((entry) => entry?.isDemo && getMoodDateKey(entry) === dateKey)) {
      const previousDate = new Date(date)
      previousDate.setDate(previousDate.getDate() - 1)
      const previousDateKey = `${previousDate.getFullYear()}-${padTime(previousDate.getMonth() + 1)}-${padTime(previousDate.getDate())}`
      const previousSleep = [...generated.sleepEntries, ...existingData.sleepEntries]
        .find((entry) => entry?.date === previousDateKey)
      let previousSleepHours = Number(previousSleep?.durationHours)
      if (!Number.isFinite(previousSleepHours) || previousSleepHours <= 0) {
        const sleepRandom = createRandom(`${previousDateKey}-health-demo`)
        const previousDaysAgo = Math.round((currentDay - new Date(previousDate.getFullYear(), previousDate.getMonth(), previousDate.getDate())) / 86400000)
        if (!existingData.moodEntries.some((entry) => entry?.isDemo && getMoodDateKey(entry) === previousDateKey)) {
          for (let index = 0; index < 4; index += 1) sleepRandom()
        }
        sleepRandom()
        previousSleepHours = 6.4 + sleepRandom() * 2.5 + Math.sin(previousDaysAgo / 8) * 0.25
      }
      const isWorkoutDay = [1, 3, 5, 6].includes(date.getDay())
      // Preserve the original random sequence used by sleep, water, and exercise generation.
      if (!existingData.moodEntries.some((entry) => entry?.isDemo && getMoodDateKey(entry) === dateKey)) {
        for (let index = 0; index < 4; index += 1) random()
      }
      for (const hour of [9, 20]) {
        const moodScore = 3
          + moodTrend * 0.25
          + (previousSleepHours - 7) * 0.55
          + (isWorkoutDay ? 0.65 : 0)
          + (moodRandom() - 0.5) * 0.9
        const mood = MOOD_RATINGS[Math.min(
          MOOD_RATINGS.length - 1,
          Math.max(0, Math.round(moodScore) - 1),
        )]
        const timestamp = createDate(year, month, day, hour, Math.floor(moodRandom() * 60))
        const tagCount = 1 + Math.floor(moodRandom() * 3)
        const tags = []
        while (tags.length < tagCount) {
          const tag = MOOD_TAGS[Math.floor(moodRandom() * MOOD_TAGS.length)]
          if (!tags.includes(tag)) tags.push(tag)
        }
        const notes = ['Had a productive day', 'Enjoyed some downtime', 'Spent time outdoors']
        generated.moodEntries.push({
          id: createId(),
          mood,
          timestamp: timestamp.toISOString(),
          date: dateText,
          time: timestamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          tags,
          ...(moodRandom() < 0.18 ? { note: notes[Math.floor(moodRandom() * notes.length)] } : {}),
          isDemo: true,
        })
      }
    }

    if (!existingData.sleepEntries.some((entry) => entry?.date === dateKey)) {
      const bedtimeMinutes = 21 * 60 + 30 + Math.floor(random() * 120)
      const sleepHours = 6.4 + random() * 2.5 + Math.sin(daysAgo / 8) * 0.25
      const durationMinutes = Math.round(sleepHours * 60)
      const wakeMinutes = (bedtimeMinutes + durationMinutes) % (24 * 60)
      const bedtime = `${padTime(Math.floor(bedtimeMinutes / 60))}:${padTime(bedtimeMinutes % 60)}`
      const wakeTime = `${padTime(Math.floor(wakeMinutes / 60))}:${padTime(wakeMinutes % 60)}`
      const durationHours = calculateSleepDuration(bedtime, wakeTime)

      generated.sleepEntries.push({
        id: createId(),
        date: dateKey,
        bedtime,
        wakeTime,
        durationHours,
        quality: Math.min(5, Math.max(1, Math.round(durationHours - 4.5 + random()))),
        isDemo: true,
      })
    }

    if (!existingData.waterEntries.some((entry) => entry?.isDemo && entry.date === dateKey)) {
      const waterRandom = createRandom(`${dateKey}-health-demo-water`)
      const meetsGoal = waterRandom() < 0.75
      const dailyTotal = waterGoalOunces * (
        meetsGoal
          ? 1 + waterRandom() * 0.15
          : 0.65 + waterRandom() * 0.15
      )
      const portions = [8, 12, 12, 16].map(
        (portion) => portion * (0.9 + random() * 0.2),
      )
      const portionTotal = portions.reduce((total, portion) => total + portion, 0)
      const waterIntakes = portions.map((portion) => (dailyTotal * portion) / portionTotal)
      const waterTimes = [8, 11, 14, 18]
      waterIntakes.forEach((amount, index) => {
        const timestamp = createDate(year, month, day, waterTimes[index], Math.floor(random() * 45))
        generated.waterEntries.push({
          id: createId(),
          date: dateKey,
          time: `${padTime(timestamp.getHours())}:${padTime(timestamp.getMinutes())}`,
          amount,
          unit: 'oz',
          amountMl: toMilliliters(amount, 'oz'),
          isDemo: true,
        })
      })
    }

    const isScheduledWorkoutDay = [1, 3, 5, 6].includes(date.getDay())
    if (isScheduledWorkoutDay
      && !existingData.exerciseEntries.some((entry) => entry?.isDemo && entry.date === dateKey)) {
      const exerciseType = EXERCISE_TYPES[Math.floor(random() * EXERCISE_TYPES.length)]
      const durationMinutes = 25 + Math.floor(random() * 46)
      const distanceUnit = random() < 0.5 ? 'mi' : 'km'
      const distance = ['Running', 'Walking', 'Cycling'].includes(exerciseType)
        ? Number((2 + random() * 5).toFixed(1))
        : null
      const caloriesPerMinute = {
        Running: 10,
        Walking: 4,
        Cycling: 8,
        'Strength training': 6,
        Swimming: 9,
      }[exerciseType] || 5

      generated.exerciseEntries.push({
        id: createId(),
        date: dateKey,
        type: exerciseType,
        durationMinutes,
        distance,
        distanceUnit,
        calories: Math.round(durationMinutes * caloriesPerMinute * (0.85 + random() * 0.3)),
        notes: 'Demo workout',
        isDemo: true,
      })
    }
  }

  return generated
}

export function removeDemoEntries(entries) {
  return entries.filter((entry) => !entry.isDemo)
}
