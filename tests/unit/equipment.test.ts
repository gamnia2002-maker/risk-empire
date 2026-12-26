import { expect, test } from 'vitest'
import { createInitialState, applyCommand } from '../../src/engine/simulation'
import { monthlyExpenses } from '../../src/engine/economy/payroll'
import { updateUnlocks } from '../../src/engine/progression/unlocks'
import { dailyCapacity, quality } from '../../src/engine/employees/productivity'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import type { Installation } from '../../src/engine/types'

test('six fixed equipment types charge once, add upkeep and improve assigned work', () => {
  let s = createInitialState(0)
  const buy = (installation: Installation) => applyCommand(s, { type:'buyEquipment', floorId:1, installation,
    commandId:'buy-' + s.equipment.length })
  const items: Installation[] = [
    { type:'ergonomic', slotId:'desk-1', employeeId:'S001' },
    { type:'dualMonitor', slotId:'desk-2', employeeId:'S004' },
    { type:'coffeeBar', slotId:'coffee-1' }, { type:'itSystem', slotId:'itSystem' },
    { type:'meetingRoom', slotId:'meetingRoom' }, { type:'claimRoom', slotId:'claimRoom' },
  ]
  for (const i of items) { s = buy(i); expect(() => buy(i)).toThrow() }
  expect(s.company.cash).toBe(2_075_000)
  expect(monthlyExpenses(s)).toBe(437800)
  const op = enqueue(s,'Operation','policyCheck','C001',1,0,30)
  const claim = enqueue(s,'Claim','majorClaim','C001',0,0,60)
  const employee = s.employees[3]!
  expect(dailyCapacity(employee,op,s.equipment) / dailyCapacity(employee,op)).toBeCloseTo(1.23)
  expect(quality(employee,claim,s.equipment) - quality(employee,claim,[])).toBeCloseTo(5)
  expect(() => buy({ type:'dualMonitor', slotId:'desk-3', employeeId:'S001' })).toThrow()
  expect(() => buy({ type:'dualMonitor', slotId:'desk-9', employeeId:'S003' })).toThrow()
})

test('expansion requires an unlock and three months of post-expansion reserves', () => {
  let s = createInitialState(2)
  const expand = () => applyCommand(s, { type:'expandOffice', floorId:1, commandId:'expand' })
  expect(expand).toThrow()
  for (let i = 0; i < 4; i++) {
    s.candidates[0]!.salary = 30000
    s = applyCommand(s, { type:'hireEmployee', department:'CE', candidateId:s.candidates[0]!.id, commandId:'hire'+i })
  }
  s.company.reputation = 55
  updateUnlocks(s)
  expect(s.progression.expansionUnlocked).toBe(true)
  expect(s.progression.level).toBe(1)
  s = expand()
  expect(s.office.floors.flatMap(f => f.seatIds)).toHaveLength(16)
  expect(s.office.floors[0].slotIds).toContain('desk-16')
  expect(expand()).toBe(s)
  expect(() => applyCommand(s, { type:'expandOffice', floorId:1, commandId:'again' })).toThrow()
})
