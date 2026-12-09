import { createContext, useContext, useState, useEffect, useRef } from 'react'
import {
  importHealthData,
  loadData,
  saveData,
  serializeHealthData,
} from '../utils/storage'
import { removeDemoEntries } from '../utils/demoDataGenerator'
import { createFile, openFile, writeFile, readFile } from '../utils/fileOperations'
import { DEFAULT_WATER_GOAL } from '../utils/waterUtils'
import { DEFAULT_EXERCISE_GOAL_MINUTES } from '../utils/exerciseUtils'

const HealthDataContext = createContext()

export function HealthDataProvider({ children }) {
  const [moodEntries, setMoodEntries] = useState([])
  const [sleepEntries, setSleepEntries] = useState([])
  const [waterEntries, setWaterEntries] = useState([])
  const [waterGoal, setWaterGoalState] = useState(DEFAULT_WATER_GOAL)
  const [exerciseEntries, setExerciseEntries] = useState([])
  const [exerciseGoalMinutes, setExerciseGoalMinutesState] = useState(DEFAULT_EXERCISE_GOAL_MINUTES)
  const [isLoaded, setIsLoaded] = useState(false)
  const [fileHandle, setFileHandle] = useState(null)
  const [fileStatus, setFileStatus] = useState('none') // 'none', 'saving', 'saved', 'error'
  const [storageFailed, setStorageFailed] = useState(false)
  const fileHandleRef = useRef(null)
  const fileSaveQueueRef = useRef(Promise.resolve())
  const fileSaveRequestRef = useRef(0)

  useEffect(() => {
    const reportFailure = () => setStorageFailed(true)
    window.addEventListener('health-storage-failure', reportFailure)
    return () => window.removeEventListener('health-storage-failure', reportFailure)
  }, [])

  // Load data on startup
  useEffect(() => {
    function initialize() {
      const loaded = loadData()
      setMoodEntries(loaded.moodEntries)
      setSleepEntries(loaded.sleepEntries)
      setWaterEntries(loaded.waterEntries)
      setWaterGoalState(loaded.waterGoal)
      setExerciseEntries(loaded.exerciseEntries)
      setExerciseGoalMinutesState(loaded.exerciseGoalMinutes)
      setIsLoaded(true)
    }
    
    initialize()
  }, [])

  // Auto-save to localStorage and file when data changes
  useEffect(() => {
    if (isLoaded) {
      setStorageFailed(!saveData(
        moodEntries,
        sleepEntries,
        waterEntries,
        waterGoal,
        exerciseEntries,
        exerciseGoalMinutes,
      ))
      saveToFile()
    }
  }, [moodEntries, sleepEntries, waterEntries, waterGoal, exerciseEntries, exerciseGoalMinutes, isLoaded])

  async function saveToFile() {
    const handle = fileHandleRef.current
    if (!handle) return

    const requestId = fileSaveRequestRef.current + 1
    fileSaveRequestRef.current = requestId
    setFileStatus('saving')
    const data = {
      moodEntries,
      sleepEntries,
      waterEntries,
      waterGoal,
      exerciseEntries,
      exerciseGoalMinutes,
      lastSaved: new Date().toISOString(),
    }
    const save = fileSaveQueueRef.current.then(() => writeFile(handle, data))
    fileSaveQueueRef.current = save
    const success = await save
    if (requestId !== fileSaveRequestRef.current) return

    if (success) {
      setFileStatus('saved')
      setTimeout(() => {
        if (requestId === fileSaveRequestRef.current) setFileStatus('none')
      }, 2000)
    } else {
      setFileStatus('error')
      setTimeout(() => {
        if (requestId === fileSaveRequestRef.current) setFileStatus('none')
      }, 3000)
    }
  }

  async function setupFileHandle() {
    const handle = await createFile()
    if (handle) {
      fileHandleRef.current = handle
      setFileHandle(handle)
      await saveToFile()
      return true
    }
    return false
  }

  async function loadFromFile() {
    const handle = await openFile()
    if (handle) {
      const read = fileSaveQueueRef.current.then(() => readFile(handle))
      fileSaveQueueRef.current = read.then(() => undefined)
      const data = await read
      if (!applyImportedData(data)) return false
      fileHandleRef.current = handle
      setFileHandle(handle)
      return true
    }
    return false
  }

  const addMoodEntry = (entry) => {
    setMoodEntries((entries) => [...entries, entry])
  }

  const deleteMoodEntry = (id) => {
    setMoodEntries((entries) => entries.filter((entry) => entry.id !== id))
  }

  const addSleepEntry = (entry) => {
    setSleepEntries((entries) => [...entries, entry])
  }

  const updateSleepEntry = (entry) => {
    setSleepEntries((entries) => entries.map((current) => (
      current.id === entry.id ? entry : current
    )))
  }

  const deleteSleepEntry = (id) => {
    setSleepEntries((entries) => entries.filter((entry) => entry.id !== id))
  }

  const addWaterEntry = (entry) => {
    setWaterEntries((entries) => [...entries, entry])
  }

  const updateWaterEntry = (entry) => {
    setWaterEntries((entries) => entries.map((current) => (
      current.id === entry.id ? entry : current
    )))
  }

  const deleteWaterEntry = (id) => {
    setWaterEntries((entries) => entries.filter((entry) => entry.id !== id))
  }

  const setWaterGoal = (goal) => {
    setWaterGoalState(goal)
  }

  const addExerciseEntry = (entry) => {
    setExerciseEntries((entries) => [...entries, entry])
  }

  const updateExerciseEntry = (entry) => {
    setExerciseEntries((entries) => entries.map((current) => (
      current.id === entry.id ? entry : current
    )))
  }

  const deleteExerciseEntry = (id) => {
    setExerciseEntries((entries) => entries.filter((entry) => entry.id !== id))
  }

  const setExerciseGoalMinutes = (goal) => {
    setExerciseGoalMinutesState(goal)
  }

  const addDemoData = (demoData) => {
    setMoodEntries((entries) => [...entries, ...demoData.moodEntries])
    setSleepEntries((entries) => [...entries, ...demoData.sleepEntries])
    setWaterEntries((entries) => [...entries, ...demoData.waterEntries])
    setExerciseEntries((entries) => [...entries, ...demoData.exerciseEntries])
  }

  const removeDemoData = () => {
    setMoodEntries(removeDemoEntries)
    setSleepEntries(removeDemoEntries)
    setWaterEntries(removeDemoEntries)
    setExerciseEntries(removeDemoEntries)
  }

  const exportData = () => {
    return serializeHealthData({
      moodEntries,
      sleepEntries,
      waterEntries,
      waterGoal,
      exerciseEntries,
      exerciseGoalMinutes,
    })
  }

  const applyImportedData = (data) => {
    const currentData = {
      moodEntries,
      sleepEntries,
      waterEntries,
      waterGoal,
      exerciseEntries,
      exerciseGoalMinutes,
    }
    const result = importHealthData(currentData, data)
    if (!result.imported) return false
    const normalized = result.data
    setMoodEntries(normalized.moodEntries)
    setSleepEntries(normalized.sleepEntries)
    setWaterEntries(normalized.waterEntries)
    setWaterGoalState(normalized.waterGoal)
    setExerciseEntries(normalized.exerciseEntries)
    setExerciseGoalMinutesState(normalized.exerciseGoalMinutes)
    return true
  }

  const importData = (jsonString) => {
    try {
      return applyImportedData(jsonString)
    } catch (error) {
      console.error('Error importing data:', error)
      return false
    }
  }

  return (
    <HealthDataContext.Provider
      value={{
        moodEntries,
        sleepEntries,
        waterEntries,
        waterGoal,
        exerciseEntries,
        exerciseGoalMinutes,
        addMoodEntry,
        deleteMoodEntry,
        addSleepEntry,
        updateSleepEntry,
        deleteSleepEntry,
        addWaterEntry,
        updateWaterEntry,
        deleteWaterEntry,
        setWaterGoal,
        addExerciseEntry,
        updateExerciseEntry,
        deleteExerciseEntry,
        setExerciseGoalMinutes,
        addDemoData,
        removeDemoData,
        exportData,
        importData,
        setupFileHandle,
        loadFromFile,
        fileHandle,
        fileStatus,
        storageFailed,
      }}
    >
      {children}
    </HealthDataContext.Provider>
  )
}

export function useHealthData() {
  const context = useContext(HealthDataContext)
  if (!context) {
    throw new Error('useHealthData must be used within HealthDataProvider')
  }
  return context
}
