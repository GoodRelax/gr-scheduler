// File: clock-reading: holdsClockReading, a test helper that finds an HH:MM clock reading only as a whole reading

export function holdsClockReading(text: string, reading: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(reading)) {
    throw new Error(`a clock reading is HH:MM, got ${JSON.stringify(reading)}`)
  }
  const at = new RegExp(`(?<![\\d:])${reading}(?!\\d)`)
  return at.test(text)
}
