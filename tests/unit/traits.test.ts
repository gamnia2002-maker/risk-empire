import { balance } from '../../src/data/balance'
import { expect, test } from 'vitest'
import { createInitialState, applyCommand } from '../../src/engine/simulation'
import { contributors, modifier, teamEffects } from '../../src/engine/employees/traits'
import { dailyCapacity, quality, updateEmployee } from '../../src/engine/employees/productivity'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { refreshCandidates } from '../../src/engine/employees/recruitment'
import { createRng } from '../../src/engine/rng'
import { attributes } from '../../src/engine/employees/attributes'

test('specialists affect only applicable work, quality and odds', () => {
  const s = createInitialState(9)
  const e = s.employees[0]!
  for (const a of attributes) e.attributes[a] = 50
  e.fatigue = 0
  e.morale = 50
  const newTask = enqueue(s, 'CE', 'acquisition', 'C001', 1, 0, 10)
  const renewal = enqueue(s, 'CE', 'renewal', 'C001', 1, 0, 10)
  const claim = enqueue(s, 'Claim', 'majorClaim', 'C001', 1, 0, 10)
  const op = enqueue(s, 'Operation', 'policyCheck', 'C001', 1, 0, 10)
  const output = (multiplier: number) => Math.round(balance.staff.baseWU * multiplier * 100) / 100
  expect([dailyCapacity(e,newTask), dailyCapacity(e,renewal)]).toEqual([output(0.9),output(1.15)])
  e.trait = 'T01'
  e.traits = [e.trait]
  expect(dailyCapacity(e,newTask)).toBe(output(1.2))
  renewal.contributions = [{ employeeId: e.id, wu: 5, quality: 50 }]
  renewal.completedWU = 5
  expect(contributors(s,renewal,'renewalChance').bonus).toBe(-0.04)
  for (const [trait, wu, q] of [['T05',9,62], ['T06',13,60], ['T09',8.5,65]] as const) {
    e.trait = trait
    e.traits = [e.trait]
    expect([dailyCapacity(e,claim), quality(e,claim,[])]).toEqual([output(wu / 10),q])
  }
  e.trait = 'T07'
  e.traits = [e.trait]
  expect([dailyCapacity(e,op), quality(e,op,[])]).toEqual([output(1.2),58])
  expect(modifier('T03','salaryBps')).toBe(11500)
  expect(modifier('T04','capacityChance')).toBe(0.05)
  expect(modifier('T10','salaryBps')).toBe(12500)
  e.trait = 'T11'
  e.traits = [e.trait]
  updateEmployee(e,1,1,10,[],2)
  expect(e.fatigue).toBeCloseTo(3.1)
  expect(e.exp).toBe(2.6)
  e.trait = 'T12'
  e.traits = [e.trait]
  e.fatigue = 0
  e.morale = 50
  expect(dailyCapacity(e)).toBe(output(0.9))
  for (const member of s.employees) { member.department = 'CE'; member.trait = 'T08'; member.traits = ['T08'] }
  expect(teamEffects(s.employees,'CE')).toEqual({ friction: 0.6, morale: 4 })
})

test('candidate pool is seeded and seats are released on dismissal', () => {
  let s = createInitialState(1)
  expect(s.candidates).toEqual(createInitialState(1).candidates)
  const old = s.candidates
  refreshCandidates(s,createRng(2).next)
  expect(s.candidates).not.toEqual(old)
  expect(s.candidates).toHaveLength(6)
  expect(s.candidates.every(x => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(x.name))).toBe(true)
  const hire = () => applyCommand(s, { type: 'hireEmployee', department: 'CE', candidateId: s.candidates[0]!.id,
    commandId: s.candidates[0]!.id })
  for (let i = 0; i < 4; i++) s = hire()
  expect(hire).toThrow()
  s = applyCommand(s,{ type:'fireEmployee', employeeId:'S001', commandId:'fire' })
  expect(hire().employees.at(-1)?.seatId).toBe('seat-1')
})
