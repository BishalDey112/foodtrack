export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function shiftLocalDate(dateKey: string, dayOffset: number): string {
  if (!isLocalDateKey(dateKey) || !Number.isInteger(dayOffset)) throw new Error('Choose a valid date and whole-day offset.')
  const [year, month, day] = dateKey.split('-').map(Number)
  return getLocalDateKey(new Date(year, month - 1, day + dayOffset))
}

export function isLocalDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}
