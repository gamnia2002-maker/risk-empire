import { expect, test } from 'vitest'
import { monthlyRent } from '../../src/engine/economy/payroll'
import { assertInvariants } from '../../src/engine/invariants'
import { simulationSession } from '../../src/engine/simulation'
import { decide } from './strategies'

test('總部擴建至三樓後，跨樓層員工持續完成工作並按月支付租金', () => {
  const run = simulationSession(1)
  const s = run.state
  function checkOffice(cap: number, rent: number) {
    expect(s.office.headcountCap).toBe(cap)
    expect(new Set(s.office.floors.flatMap(f => f.seatIds)).size).toBe(cap)
    expect(monthlyRent(s)).toBe(rent)
    assertInvariants(s)
  }
  checkOffice(8, 60000)
  run.send({ type:'EXPAND_FLOOR', floor:2, commandId:'build-2' })
  checkOffice(16, 100000)
  for (const { id } of [...s.candidates])
    run.send({ type:'hireEmployee', candidateId:id, department:'CE', commandId:'hire-' + id })
  expect(s.employees.length).toBeGreaterThan(8)
  run.send({ type:'EXPAND_FLOOR', floor:3, commandId:'build-3' })
  checkOffice(32, 175000)
  expect(s.office.unlockedFloors).toEqual([1,2,3])
  const employeeId = s.employees.find(e => e.department === 'Operation')!.id
  run.send({ type:'ASSIGN_EMPLOYEE_FLOOR', employeeId, floor:3, commandId:'move' })

  for (let day = 1; day <= 60; day++) {
    run.tick()
    decide(run, 'balanced')
    expect(s.gameDay).toBe(day)
    assertInvariants(s)
  }
  expect(s.ledger.filter(e => e.kind === 'rent').map(e => [e.day, e.amount]))
    .toEqual([[30, 175000], [60, 175000]])
  const contributors = new Set(s.tasks.filter(t => t.status === 'completed')
    .flatMap(t => t.contributions.map(c => c.employeeId)))
  expect(new Set(s.employees.filter(e => contributors.has(e.id)).map(e => e.floorId)))
    .toEqual(new Set([1,2,3]))
})
