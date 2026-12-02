import { isValidSleepEntries } from './sleepHelpers'
import { DEFAULT_WATER_GOAL, isValidWaterEntries, isValidWaterGoal } from './waterUtils'
import {
  DEFAULT_EXERCISE_GOAL_MINUTES,
  isValidExerciseEntries,
  isValidExerciseGoal,
} from './exerciseUtils'
import { MOOD_TAGS } from './moodHelpers'

const STORAGE_KEY = 'healthTrackingData'
const FILE_HANDLE_KEY = 'healthTrackingFileHandle'

export function isValidMoodEntries(entries) {
  return Array.isArray(entries) && entries.every((entry) => (
    entry
    && typeof entry === 'object'
    && !Array.isArray(entry)
    && Number.isInteger(entry.mood)
    && entry.mood >= 1
    && entry.mood <= 5
    && entry.id !== undefined
    && entry.id !== null
    && entry.id !== ''
    && entry.timestamp !== undefined
    && entry.timestamp !== null
    && entry.timestamp !== ''
    && (entry.note === undefined || (typeof entry.note === 'string' && entry.note.length <= 500))
    && (entry.tags === undefined || (
      Array.isArray(entry.tags) && entry.tags.every((tag) => MOOD_TAGS.includes(tag))
    ))
  ))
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
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return normalizeData(JSON.parse(stored))
    }
  } catch (error) {
    console.error('Error loading from localStorage:', error)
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
  } catch (error) {
    console.error('Error saving to localStorage:', error)
  }
}

export function saveFileHandleInfo(fileHandle) {
  const info = { name: fileHandle.name, kind: fileHandle.kind }
  localStorage.setItem(FILE_HANDLE_KEY, JSON.stringify(info))
}

export function getFileHandleInfo() {
  try {
    const stored = localStorage.getItem(FILE_HANDLE_KEY)
    return stored ? JSON.parse(stored) : null
  } catch (error) {
    return null
  }
}
