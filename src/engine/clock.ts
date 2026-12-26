import { balance } from '../data/balance'
import type { GameSpeed } from './types'

const { secondsPerDay, daysPerMonth, daysPerYear } = balance.time
export const gameMonth = (day: number) => Math.max(1, Math.ceil(day / daysPerMonth))
export const gameYear = (day: number) => Math.max(1, Math.ceil(day / daysPerYear))

// Elapsed foreground milliseconds only. Returning false stops catch-up at a decision.
export function createClock() {
  let remainder = 0
  return {
    reset() { remainder = 0 },
    advance(ms: number, speed: GameSpeed, tick: () => void | boolean, visible = true) {
      if (!Number.isFinite(ms) || ms < 0 || ms > Number.MAX_SAFE_INTEGER / 3) throw new RangeError('Elapsed time')
      if (!visible || !speed) return 0
      const step = secondsPerDay[1] * 1000
      remainder += ms * speed
      let days = 0
      while (remainder >= step) {
        remainder -= step
        days++
        if (tick() === false) {
          remainder = 0
          break
        }
      }
      return days
    },
  }
}
