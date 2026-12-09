let lastUniqueId = 0

export function getTodayFormatted() {
  const today = new Date()
  return today.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })
}

export function createUniqueId(entries) {
  let id = Math.max(Date.now(), lastUniqueId + 1)
  while (entries.some((entry) => String(entry.id) === String(id))) {
    id += 1
  }
  lastUniqueId = id
  return id
}

export function isValidRecordId(id) {
  return (Number.isSafeInteger(id) && id >= 0)
    || (typeof id === 'string' && id.trim().length > 0 && id.length <= 100)
}

export function reportStorageFailure() {
  window.dispatchEvent(new Event('health-storage-failure'))
}
