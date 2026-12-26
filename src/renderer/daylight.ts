export type Daylight = 'morning' | 'afternoon' | 'night'

export function weeklyLight(day: number): Daylight {
  const phase = day % 7
  return phase < 2 ? 'morning' : phase < 5 ? 'afternoon' : 'night'
}
