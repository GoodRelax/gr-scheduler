// DFC-4048: finds an "HH:MM" reading in a header text WITHOUT matching a piece of
// a longer reading. A header such as "06:13:09" holds the reading "06:13" and,
// as a bare substring, also "13:09" (minutes:seconds). When the reader's clock
// reads 06:13:09 and UTC reads 13:09, a substring search takes the seconds for a
// UTC hour and minute. A reading counts only when no digit or colon stands
// directly before it and no digit directly after it, so "13:09" inside
// "06:13:09" is not a reading, while "06:13" in "06:13:09" is.
export function holdsClockReading(text: string, reading: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(reading)) {
    throw new Error(`a clock reading is HH:MM, got ${JSON.stringify(reading)}`)
  }
  const at = new RegExp(`(?<![\\d:])${reading}(?!\\d)`)
  return at.test(text)
}
