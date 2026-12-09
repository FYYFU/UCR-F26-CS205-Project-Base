import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  calculateCorrelations,
} from '../src/utils/correlations.js'
import {
  getDailyMoodMap,
  getLocalDateKey,
  getMonthCalendarCells,
  getMoodDateKey,
  getMonthlyMoodSummary,
} from '../src/utils/moodCalendar.js'
import { getStreakStats } from '../src/utils/streaks.js'
import {
  calculateStatistics,
  getLastDaysDateRange,
} from '../src/utils/statistics.js'
import {
  DEFAULT_EXERCISE_GOAL_MINUTES,
  getExerciseDateString,
  getWeeklyExerciseData,
  isValidExerciseEntries,
  isValidExerciseGoal,
} from '../src/utils/exerciseUtils.js'
import {
  calculateSleepDuration,
  getLocalDateString,
  isValidSleepEntries,
} from '../src/utils/sleepHelpers.js'
import {
  createDemoData,
  removeDemoEntries,
} from '../src/utils/demoDataGenerator.js'
import {
  importHealthData,
  isValidImportData,
  isValidMoodEntries,
  serializeHealthData,
} from '../src/utils/storage.js'
import {
  DEFAULT_WATER_GOAL,
  fromMilliliters,
  getLocalDateTime,
  isValidWaterEntries,
  isValidWaterGoal,
  toMilliliters,
} from '../src/utils/waterUtils.js'

const today = getLocalDateTime().date

function dateKey(day, month = 1, year = 2024) {
  return getLocalDateKey(new Date(year, month - 1, day, 12))
}

function createMoodEntry(id, date, mood, isDemo = false) {
  return { id, date, mood, isDemo }
}

function emptyData() {
  return {
    moodEntries: [],
    sleepEntries: [],
    waterEntries: [],
    exerciseEntries: [],
    waterGoal: DEFAULT_WATER_GOAL,
    exerciseGoalMinutes: DEFAULT_EXERCISE_GOAL_MINUTES,
  }
}

test('mood validation accepts bounded notes and known unique tags', () => {
  const entry = {
    id: 1,
    mood: 4,
    timestamp: new Date().toISOString(),
    note: 'x'.repeat(500),
    tags: ['Work', 'Outdoors'],
  }

  assert.equal(isValidMoodEntries([entry]), true)
  assert.equal(isValidMoodEntries([{ ...entry, mood: 6 }]), false)
  assert.equal(isValidMoodEntries([{ ...entry, note: 'x'.repeat(501) }]), false)
  assert.equal(isValidMoodEntries([{ ...entry, tags: ['Work', 'Work'] }]), false)
  assert.equal(isValidMoodEntries([{ ...entry, tags: ['Unknown'] }]), false)
  assert.equal(isValidMoodEntries([{ ...entry, id: 1 }, { ...entry, id: 1 }]), false)
})

test('sleep duration handles midnight and rejects invalid or equal times', () => {
  assert.equal(calculateSleepDuration('22:30', '06:30'), 8)
  assert.equal(calculateSleepDuration('23:45', '00:15'), 0.5)
  assert.equal(calculateSleepDuration('24:00', '06:00'), null)
  assert.equal(calculateSleepDuration('08:00', '08:00'), null)
})

test('sleep validation rejects duplicate dates and IDs', () => {
  const entry = {
    id: 1,
    date: '2024-02-29',
    bedtime: '22:00',
    wakeTime: '06:00',
    durationHours: 8,
    quality: 4,
  }
  assert.equal(isValidSleepEntries([entry]), true)
  assert.equal(isValidSleepEntries([entry, { ...entry, id: 2 }]), false)
  assert.equal(isValidSleepEntries([entry, { ...entry, date: '2024-03-01' }]), false)
  assert.equal(isValidSleepEntries([{ ...entry, date: '2024-02-30' }]), false)
})

test('water conversions, goals, and entry validation cover invalid inputs', () => {
  assert.equal(toMilliliters(1, 'oz'), 29.5735295625)
  assert.equal(fromMilliliters(29.5735295625, 'oz'), 1)
  assert.equal(toMilliliters(250, 'ml'), 250)
  assert.equal(isValidWaterGoal({ amount: 64, unit: 'oz' }), true)
  assert.equal(isValidWaterGoal({ amount: 0, unit: 'oz' }), false)
  assert.equal(isValidWaterGoal({ amount: Infinity, unit: 'ml' }), false)

  const entry = {
    id: 2,
    date: today,
    time: '10:30',
    amount: 16,
    unit: 'oz',
    amountMl: toMilliliters(16, 'oz'),
  }
  assert.equal(isValidWaterEntries([entry]), true)
  assert.equal(isValidWaterEntries([entry, { ...entry, id: 2 }]), false)
  assert.equal(isValidWaterEntries([{ ...entry, time: '25:00' }]), false)
  assert.equal(isValidWaterEntries([{ ...entry, amountMl: 1 }]), false)
})

test('exercise validation, weekly totals, and goal validation', () => {
  const entry = {
    id: 3,
    date: getExerciseDateString(),
    type: 'Running',
    durationMinutes: 30,
    distance: 5,
    distanceUnit: 'km',
    calories: 250,
    notes: 'Easy run',
  }
  assert.equal(isValidExerciseEntries([entry]), true)
  assert.equal(isValidExerciseEntries([{ ...entry, durationMinutes: 0 }]), false)
  assert.equal(isValidExerciseEntries([{ ...entry, type: 'Flying' }]), false)
  assert.equal(isValidExerciseEntries([{ ...entry, notes: 'x'.repeat(501) }]), false)
  assert.equal(isValidExerciseEntries([entry, { ...entry, id: 3 }]), false)
  assert.equal(isValidExerciseGoal(150), true)
  assert.equal(isValidExerciseGoal(1.5), false)

  const week = getWeeklyExerciseData([
    { ...entry, date: '2024-01-01', durationMinutes: 10 },
    { ...entry, id: 4, date: '2024-01-07', durationMinutes: 30 },
  ], new Date(2024, 0, 7, 12))
  assert.equal(week.length, 7)
  assert.equal(week[0].date, '2024-01-01')
  assert.equal(week.reduce((sum, day) => sum + day.durationMinutes, 0), 40)
})

test('mood calendar respects leap days and year boundaries', () => {
  assert.equal(getMoodDateKey({ date: '12/31/2024' }), '2024-12-31')
  assert.equal(getMoodDateKey({ date: '2025-02-29' }), null)

  const february = getMonthCalendarCells(2024, 1)
  assert.equal(february.length, 35)
  assert.equal(february[4].getDate(), 1)
  assert.equal(february[32].getDate(), 29)

  const entries = [
    createMoodEntry(1, '2024-12-31', 2),
    createMoodEntry(2, '2025-01-01', 5),
    createMoodEntry(3, '2024-02-29', 4),
  ]
  const daily = getDailyMoodMap(entries)
  const decemberSummary = getMonthlyMoodSummary(daily, 2024, 11)
  assert.equal(decemberSummary.average, 2)
  assert.equal(decemberSummary.daysWithEntries, 1)
  assert.equal(getLocalDateKey(new Date(2025, 0, 1, 12)), '2025-01-01')
})

test('statistics filter dates and separate simulated data', () => {
  const result = calculateStatistics({
    ...emptyData(),
    moodEntries: [
      createMoodEntry(1, '2024-01-01', 3),
      createMoodEntry(2, '2024-01-02', 5, true),
      createMoodEntry(3, '2024-01-04', 1),
    ],
    startDate: '2024-01-01',
    endDate: '2024-01-03',
    includeDemo: false,
    today: new Date(2024, 0, 3, 12),
  })

  assert.equal(result.dailyData.length, 3)
  assert.equal(result.summary.moodEntryCount, 1)
  assert.equal(result.summary.averageMood, 3)
  assert.equal(result.dailyData[1].moodDemoCount, 0)
  assert.equal(calculateStatistics({
    ...emptyData(),
    startDate: '2024-02-30',
    endDate: '2024-03-01',
  }), null)
})

test('statistics represent missing measurements without inventing averages', () => {
  const result = calculateStatistics({
    ...emptyData(),
    startDate: '2024-01-01',
    endDate: '2024-01-02',
    today: new Date(2024, 0, 2, 12),
  })
  assert.equal(result.summary.averageMood, null)
  assert.equal(result.summary.averageSleepDuration, null)
  assert.equal(result.summary.averageWaterDaily, null)
  assert.equal(result.summary.workoutCount, 0)
  assert.equal(getLastDaysDateRange(7, new Date(2024, 0, 3, 12)).startDate, '2023-12-28')
})

test('Pearson correlations use paired days and return null for insufficient or constant data', () => {
  const dates = Array.from({ length: 7 }, (_, index) => dateKey(index + 2))
  const moodEntries = dates.flatMap((date, index) => {
    const averageMoods = [[1], [1, 2], [2], [2, 3], [3], [3, 4], [4]][index]
    return averageMoods.map((mood, item) => createMoodEntry(`${index}-${item}`, date, mood))
  })
  const sleepEntries = dates.map((date, index) => ({
    date: dateKey(index + 1),
    durationHours: index + 5,
  }))
  const sleep = calculateCorrelations({ moodEntries, sleepEntries }).sleep
  assert.equal(sleep.days, 7)
  assert.ok(Math.abs(sleep.pearsonR - 1) < 1e-12)

  const insufficient = calculateCorrelations({
    moodEntries: moodEntries.slice(0, 6),
    sleepEntries,
  }).sleep
  assert.equal(insufficient.hasEnoughData, false)
  assert.equal(insufficient.pearsonR, null)

  const exerciseEntries = dates.map((date) => ({ date, durationMinutes: 20 }))
  const constant = calculateCorrelations({ moodEntries, exerciseEntries }).exercise
  assert.equal(constant.hasEnoughData, true)
  assert.equal(constant.pearsonR, null)
})

test('correlation demo filter and missing-data pairing are explicit', () => {
  const date = '2024-01-02'
  const moodEntries = [
    createMoodEntry(1, date, 2),
    createMoodEntry(2, date, 5, true),
  ]
  const sleepEntries = [
    { date: '2024-01-01', durationHours: 8 },
    { date: '2024-01-01', durationHours: 2, isDemo: true },
  ]
  const realOnly = calculateCorrelations({
    moodEntries,
    sleepEntries,
    includeDemo: false,
  })
  const withDemo = calculateCorrelations({ moodEntries, sleepEntries })

  assert.equal(realOnly.overallMood, 2)
  assert.equal(realOnly.sleep.points[0].x, 8)
  assert.equal(withDemo.overallMood, 3.5)
  assert.equal(withDemo.sleep.points[0].x, 10)
  assert.equal(realOnly.water.days, 0)
})

test('streaks calculate current and longest runs across gaps', () => {
  const dates = [
    '2024-01-01',
    '2024-01-02',
    '2024-01-03',
    '2024-01-08',
    '2024-01-09',
    '2024-01-10',
    '2024-01-11',
  ]
  assert.deepEqual(getStreakStats(dates, '2024-01-10'), { current: 3, longest: 3 })
  assert.deepEqual(getStreakStats(dates, '2024-01-12'), { current: 4, longest: 4 })
})

test('demo generation is repeatable by date and leaves existing real records alone', () => {
  const anchor = new Date(2024, 0, 10, 12)
  const existing = emptyData()
  const generated = createDemoData(7, existing, anchor)
  assert.ok(generated.moodEntries.length > 0)
  assert.ok(generated.sleepEntries.length > 0)
  assert.ok(generated.waterEntries.length > 0)
  assert.ok(generated.exerciseEntries.length > 0)
  const allIds = Object.values(generated).flat().map((entry) => entry.id)
  assert.equal(new Set(allIds).size, allIds.length)
  assert.ok(Object.values(generated).flat().every((entry) => entry.isDemo === true))

  const withGenerated = {
    ...existing,
    moodEntries: generated.moodEntries,
    sleepEntries: generated.sleepEntries,
    waterEntries: generated.waterEntries,
    exerciseEntries: generated.exerciseEntries,
  }
  const next = createDemoData(7, withGenerated, anchor)
  assert.deepEqual(next, {
    moodEntries: [],
    sleepEntries: [],
    waterEntries: [],
    exerciseEntries: [],
  })
})

test('demo removal preserves real records', () => {
  const real = { id: 1, isDemo: false }
  const demo = { id: 2, isDemo: true }
  assert.deepEqual(removeDemoEntries([real, demo]), [real])
})

test('JSON import/export retains legacy fields and fills backward-compatible defaults', async () => {
  const legacy = JSON.parse(await readFile(new URL('../example-data.json', import.meta.url), 'utf8'))
  const current = emptyData()
  const importResult = importHealthData(current, legacy)
  assert.equal(importResult.imported, true)
  assert.equal(importResult.data.moodEntries.length, legacy.moodEntries.length)
  assert.deepEqual(importResult.data.sleepEntries, [])
  assert.equal(importResult.data.exerciseGoalMinutes, DEFAULT_EXERCISE_GOAL_MINUTES)

  const exportedAt = new Date('2024-01-01T00:00:00.000Z')
  const serialized = serializeHealthData(importResult.data, exportedAt)
  const exported = JSON.parse(serialized)
  assert.equal(exported.exportedAt, exportedAt.toISOString())
  assert.deepEqual(exported.moodEntries, legacy.moodEntries)
  assert.equal(isValidImportData(exported), true)
})

test('failed JSON imports preserve existing records and reject invalid JSON or data', () => {
  const current = emptyData()
  current.moodEntries.push(createMoodEntry(1, '2024-01-01', 4))
  const originalEntries = current.moodEntries

  const malformedJson = importHealthData(current, '{not json')
  assert.equal(malformedJson.imported, false)
  assert.equal(malformedJson.data, current)
  assert.equal(current.moodEntries, originalEntries)

  const invalidOtherTracker = {
    moodEntries: [{ id: 2, mood: 5, timestamp: new Date().toISOString() }],
    sleepEntries: [],
    waterEntries: [],
    exerciseEntries: [{ id: 3, date: today, type: 'Unknown', durationMinutes: 20 }],
  }
  const rejected = importHealthData(current, invalidOtherTracker)
  assert.equal(rejected.imported, false)
  assert.equal(rejected.data, current)
  assert.equal(current.moodEntries[0].id, 1)
})

test('future dates are rejected by tracker validators', () => {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const futureDate = getLocalDateString(tomorrow)
  const timestamp = new Date(Date.now() + 60_000).toISOString()
  assert.equal(isValidMoodEntries([{ id: 1, mood: 3, timestamp }]), false)
  assert.equal(isValidSleepEntries([{
    id: 1,
    date: futureDate,
    bedtime: '22:00',
    wakeTime: '06:00',
    durationHours: 8,
    quality: 3,
  }]), false)
})
