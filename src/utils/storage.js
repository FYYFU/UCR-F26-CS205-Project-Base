import { isValidSleepEntries } from './sleepHelpers'
import { DEFAULT_WATER_GOAL, isValidWaterEntries, isValidWaterGoal } from './waterUtils'
import {
  DEFAULT_EXERCISE_GOAL_MINUTES,
  isValidExerciseEntries,
  isValidExerciseGoal,
} from './exerciseUtils'
import { MOOD_TAGS } from './moodHelpers'
import { isValidDateString } from './waterUtils'
import { isValidRecordId, reportStorageFailure } from './helpers'

const STORAGE_KEY = 'healthTrackingData'
const TIMESTAMP_PATTERN = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/

export function isValidMoodEntries(entries) {
  if (!Array.isArray(entries)) return false

  const ids = new Set()
  return entries.every((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false
    const timestampMatch = typeof entry.timestamp === 'string'
      ? entry.timestamp.match(TIMESTAMP_PATTERN)
      : null
    const timestamp = timestampMatch ? Date.parse(entry.timestamp) : NaN
    const timestampIsValid = timestampMatch
      && isValidDateString(timestampMatch[1])
      && Number.isFinite(timestamp)
    const tagsAreValid = entry.tags === undefined || (
      Array.isArray(entry.tags)
      && entry.tags.length <= MOOD_TAGS.length
      && new Set(entry.tags).size === entry.tags.length
      && entry.tags.every((tag) => MOOD_TAGS.includes(tag))
    )
    const id = String(entry.id)

    if (!isValidRecordId(entry.id)
      || ids.has(id)
      || !Number.isInteger(entry.mood)
      || entry.mood < 1
      || entry.mood > 5
      || !timestampIsValid
      || timestamp > Date.now()
      || (entry.date !== undefined && (
        typeof entry.date !== 'string' || entry.date.length === 0 || entry.date.length > 100
      ))
      || (entry.time !== undefined && (
        typeof entry.time !== 'string' || entry.time.length === 0 || entry.time.length > 100
      ))
      || (entry.note !== undefined && (
        typeof entry.note !== 'string' || entry.note.length > 500
      ))
      || !tagsAreValid
      || (entry.isDemo !== undefined && typeof entry.isDemo !== 'boolean')) {
      return false
    }

    ids.add(id)
    return true
  })
}

export function isValidImportData(data) {
  return data !== null
    && typeof data === 'object'
    && !Array.isArray(data)
    && isValidMoodEntries(data.moodEntries)
    && (data.sleepEntries === undefined || isValidSleepEntries(data.sleepEntries))
    && (data.waterEntries === undefined || isValidWaterEntries(data.waterEntries))
    && (data.waterGoal === undefined || isValidWaterGoal(data.waterGoal))
    && (data.exerciseEntries === undefined || isValidExerciseEntries(data.exerciseEntries))
    && (data.exerciseGoalMinutes === undefined || isValidExerciseGoal(data.exerciseGoalMinutes))
}

export function importHealthData(currentData, importedData) {
  if (typeof importedData === 'string') {
    try {
      importedData = JSON.parse(importedData)
    } catch (error) {
      if (error instanceof SyntaxError) {
        return { imported: false, data: currentData }
      }
      throw error
    }
  }
  if (!isValidImportData(importedData)) {
    return { imported: false, data: currentData }
  }
  return { imported: true, data: normalizeData(importedData) }
}

export function serializeHealthData(data, exportedAt = new Date()) {
  return JSON.stringify({ ...data, exportedAt: exportedAt.toISOString() }, null, 2)
}

export function normalizeData(data) {
  const source = data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  const moodIsValid = source.moodEntries === undefined || isValidMoodEntries(source.moodEntries)
  const sleepIsValid = source.sleepEntries === undefined || isValidSleepEntries(source.sleepEntries)
  const waterIsValid = source.waterEntries === undefined || isValidWaterEntries(source.waterEntries)
  const exerciseIsValid = source.exerciseEntries === undefined
    || isValidExerciseEntries(source.exerciseEntries)

  if (!moodIsValid) {
    console.error('Invalid mood records; ignoring mood data.')
  }
  if (!sleepIsValid) {
    console.error('Invalid sleep records; ignoring sleep data.')
  }
  if (!waterIsValid) {
    console.error('Invalid water records; ignoring water data.')
  }
  if (!exerciseIsValid) {
    console.error('Invalid exercise records; ignoring exercise data.')
  }

  return {
    moodEntries: moodIsValid ? source.moodEntries || [] : [],
    sleepEntries: sleepIsValid ? source.sleepEntries || [] : [],
    waterEntries: waterIsValid ? source.waterEntries || [] : [],
    waterGoal: isValidWaterGoal(source.waterGoal) ? source.waterGoal : DEFAULT_WATER_GOAL,
    exerciseEntries: exerciseIsValid ? source.exerciseEntries || [] : [],
    exerciseGoalMinutes: isValidExerciseGoal(source.exerciseGoalMinutes)
      ? source.exerciseGoalMinutes
      : DEFAULT_EXERCISE_GOAL_MINUTES,
  }
}

export function loadData() {
  let stored
  try {
    stored = localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    console.error('Error loading from localStorage:', error)
    reportStorageFailure()
    return normalizeData()
  }
  if (stored) {
    try {
      return normalizeData(JSON.parse(stored))
    } catch (error) {
      console.error('Error parsing saved health data:', error)
    }
  }
  return normalizeData()
}

export function saveData(
  moodEntries,
  sleepEntries = [],
  waterEntries = [],
  waterGoal = DEFAULT_WATER_GOAL,
  exerciseEntries = [],
  exerciseGoalMinutes = DEFAULT_EXERCISE_GOAL_MINUTES,
) {
  try {
    const data = {
      moodEntries,
      sleepEntries,
      waterEntries,
      waterGoal,
      exerciseEntries,
      exerciseGoalMinutes,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch (error) {
    console.error('Error saving to localStorage:', error)
    return false
  }
}
