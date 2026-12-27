import { balance } from '../../src/data/balance'
import { expect, test } from 'vitest'
import { createInitialState } from '../../src/engine/simulation'
import { attributes, gainExperience, skill } from '../../src/engine/employees/attributes'
import { dailyCapacity, updateEmployee } from '../../src/engine/employees/productivity'

test('weighted ability and normal load use the GDD multipliers', () => {
  const e = createInitialState(0).employees[0]!
  for (const a of attributes) e.attributes[a] = 50
  e.fatigue = 0
  e.morale = 50
  expect(skill(e)).toBeCloseTo(50)
  expect(dailyCapacity(e)).toBe(balance.staff.baseWU)
  updateEmployee(e,1,1,10)
  expect([e.fatigue,e.morale,e.exp]).toEqual([1,50.15,2])
})

test('overload caps, mandatory rest, growth cap and attribute ceiling', () => {
  const e = createInitialState(0).employees[0]!
  e.fatigue = 81
  updateEmployee(e,1,9,0)
  expect(e.forcedRestDay).toBe(2)
  updateEmployee(e,2,0,0)
  expect(e.fatigue).toBe(65)
  expect(e.forcedRestDay).toBeNull()
  gainExperience(e,1500)
  expect([e.growthThisMonth,e.exp]).toEqual([2,100])
  for (const a of attributes) e.attributes[a] = 100
  e.growthThisMonth = 0
  gainExperience(e,1)
  expect(e.growthThisMonth).toBe(0)
})
