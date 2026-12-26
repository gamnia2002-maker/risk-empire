import { expect, test } from 'vitest'
import { createClock, gameMonth, gameYear } from '../../src/engine/clock'
import { createInitialState, stepDay } from '../../src/engine/simulation'

test('scaled foreground time advances identical whole days', () => {
  function run(speed: 1 | 3) {
    let s = createInitialState(42)
    const clock = createClock()
    const tick = () => { s = stepDay(s) }
    clock.advance(100000, 0, tick)
    clock.advance(100000, speed, tick, false)
    clock.advance(123, speed, tick)
    clock.advance(360000 / speed - 123, speed, tick)
    expect(s.gameDay).toBe(60)
    return s
  }
  expect(run(1)).toEqual(run(3))
  expect([gameMonth(30), gameMonth(31), gameYear(360), gameYear(361)]).toEqual([1,2,1,2])
})

test('decisions discard pending ticks', () => {
  const clock = createClock()
  expect(clock.advance(15000,3,() => false)).toBe(1)
  expect(clock.advance(1999,3,() => {})).toBe(0)
})
