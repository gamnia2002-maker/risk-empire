import { expect, test } from 'vitest'
import { firstNames, lastNames } from '../../src/data/employeeNames'
import { traits } from '../../src/data/traits'
import { applyCommand, createInitialState, stepDay } from '../../src/engine/simulation'
import { skill, attributes } from '../../src/engine/employees/attributes'
import { employeeName } from '../../src/engine/employees/names'
import { getDepartmentLeaderSummary } from '../../src/engine/employees/leader'
import { exclusions, validTraits } from '../../src/engine/employees/traits'
import { payMonthly } from '../../src/engine/economy/payroll'
import { recognizeRevenue, settle } from '../../src/engine/economy/receivables'
import { advanceCrisis, computeCashRunwayDays, patienceDays, previewLayoff, previewSalaryCut,
  previewSellEquipment, repayArrears, syncCrisis, totalArrears } from '../../src/engine/economy/survival'
import { assertInvariants } from '../../src/engine/invariants'
import { validateSave } from '../../src/persistence/validation'

test('English identities are stable, unique and editable for the CEO', () => {
  expect(new Set(firstNames).size).toBeGreaterThanOrEqual(200)
  expect(new Set(lastNames).size).toBeGreaterThanOrEqual(150)
  const s = createInitialState(5)
  expect(s.company.ceoName).toBe('CEO')
  expect(createInitialState(5, { ceoName: '   ' }).company.ceoName).toBe('CEO')
  expect(createInitialState(5, { ceoName: 'Lou Kim' }).company.ceoName).toBe('Lou Kim')
  expect(applyCommand(s, { type: 'setCeoName', ceoName: ' Sam Liu ', commandId: 'name' }).company.ceoName).toBe('Sam Liu')
  expect(s.employees.map(e => e.name)).toEqual(['Annie Chen','Ethan Lin','Michelle Wang','Olivia Huang'])
  const used = new Set([...s.employees, ...s.candidates].map(e => e.name))
  const first = employeeName('legacy', 42, used)
  expect(employeeName('legacy', 42, new Set())).toBe(first)
  expect(employeeName('legacy', 42, used)).not.toBe(first)
  for (let i = 0; i < 1000; i++) expect(employeeName(String(i), 5, used)).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/)
  expect(used.size).toBe(1012)
})

test('six weighted abilities stay calibrated and trait pairs cannot conflict', () => {
  const s = createInitialState(7)
  expect(attributes).toHaveLength(6)
  const old = [68.75, 70.2, 74.3, 71.6]
  s.employees.forEach((e,i) => expect(Math.abs(skill(e) / old[i]! - 1)).toBeLessThan(0.05))
  expect(Object.keys(traits)).toHaveLength(24)
  for (const pair of exclusions) expect(validTraits(pair)).toBe(false)
  expect(validTraits(['T13','T18','T22'])).toBe(false)
  expect(validTraits(['T13','T18'])).toBe(true)
  s.employees[0]!.traits = ['T01']
  expect(() => assertInvariants(s)).toThrow(/traits/)
})

test('leader, highest rank deputy, vacant shift, replacement and removal', () => {
  let s = createInitialState(1)
  const head = s.employees[0]!
  Object.assign(head, { rank: 'department_head', experience: 1050, traits: ['T02','T13'] })
  for (const a of attributes) head.attributes[a] = 70
  s = applyCommand(s, { type: 'appointHead', commandId: 'head', department: 'CE', employeeId: head.id })
  const summary = () => getDepartmentLeaderSummary(s, 'CE')
  expect(summary()).toMatchObject({ mode: 'leader', scoreL: 78, dailyMoodDelta: 1.12 })
  expect(summary().efficiencyE).toBeCloseTo(1.14)
  for (const candidate of s.candidates.slice(0,2))
    s = applyCommand(s, { type: 'hireEmployee', commandId: candidate.id, candidateId: candidate.id, department: 'CE' })
  const deputy = s.employees.at(-1)!
  Object.assign(deputy, { rank: 'department_head', experience: 1050, traits: [], trait: null })
  for (const a of attributes) deputy.attributes[a] = 75
  s = applyCommand(s, { type: 'grantPaidLeave', commandId: 'leave', employeeId: head.id })
  expect(summary()).toMatchObject({ mode: 'deputy', deputyId: deputy.id, efficiencyE: 1.0875, dailyMoodDelta: 0.7 })
  s = applyCommand(s, { type: 'appointHead', commandId: 'replace', department: 'CE', employeeId: deputy.id })
  expect(s.employees).toHaveLength(6)
  s = applyCommand(s, { type: 'removeHead', commandId: 'clear', department: 'CE' })
  expect(summary()).toMatchObject({ leaderId: null, mode: 'vacant' })
  s = applyCommand(s, { type: 'appointHead', commandId: 'again', department: 'CE', employeeId: deputy.id })
  s = applyCommand(s, { type: 'layoffEmployee', commandId: 'depart', employeeId: deputy.id })
  expect(summary().mode).toBe('deputy')
  for (const e of s.employees) e.attendanceStatus = 'forced_rest'
  expect(summary()).toMatchObject({ mode: 'vacant', efficiencyE: 0.9, dailyMoodDelta: 0 })
})

function shortfall() {
  const s = createInitialState(3)
  for (let m = 1; m <= 8; m++) payMonthly(s, s.gameDay = 30 * m)
  assertInvariants(s)
  return s
}

test('negative cash freezes bonuses after six days and cannot end a staffed company', () => {
  const s = createInitialState(1)
  expect(s.company.crisisStage).toBe('normal')
  s.company.cash = -1
  for (let day = 1; day <= 35; day++) {
    s.gameDay = day
    advanceCrisis(s)
    expect(s.company.crisisStage).toBe(day < 7 ? 'warning' : 'bonus_freeze')
    expect(s.company.status).toBe('crisis')
  }
  expect(() => applyCommand(s, { type: 'grantSpotRaiseOrBonus', employeeId: 'S001', mode: 'bonus', commandId: 'b' }))
    .toThrow(/frozen/)
  payMonthly(s, s.gameDay = 360)
  expect(s.ledger.some(e => e.kind === 'annualBonus')).toBe(false)
  expect(s.company.crisisStage).toBe('arrears')
})

test('deterministic exodus retains debt and ends only when the last employee leaves', () => {
  const s = shortfall()
  const debt = totalArrears(s)
  expect(debt).toBe(143500)
  const e = s.employees[0]!
  e.traits = ['T02','T16']
  expect(patienceDays(e)).toBe(37)
  e.traits = ['T02','T24']
  expect(patienceDays(e)).toBe(23)
  const replay = structuredClone(s)
  const stages = new Set<string>()
  for (let day = 241; day < 340 && s.employees.length; day++) {
    for (const state of [s,replay]) {
      state.gameDay = day
      advanceCrisis(state)
      expect(state.company.status === 'bankrupt').toBe(!state.employees.length)
      stages.add(state.company.crisisStage)
    }
  }
  expect(stages.has('exodus')).toBe(true)
  expect(s.resignedEmployees).toHaveLength(4)
  expect(s).toEqual(replay)
  expect(totalArrears(s)).toBe(debt)
  expect(stepDay(s)).toBe(s)
  assertInvariants(s)
})

test('partial collections repay active staff first and grant recovery only on final repayment', () => {
  let s = shortfall()
  s = applyCommand(s, { type: 'fireEmployee', commandId: 'depart', employeeId: 'S003' })
  const p = s.policies[0]!
  p.commissionStatus = 'pending'
  recognizeRevenue(s, { kind: 'new', policyId: p.id, term: p.term })
  const id = s.receivables[0]!.id
  settle(s, id, 'collection', s.gameDay, { id: 'part', amount: 260000 })
  expect(s.company.cash).toBe(0)
  expect(s.company.crisisStage).toBe('arrears')
  expect(s.employees.every(e => !e.owedArrears && e.morale === 75)).toBe(true)
  expect(s.resignedEmployees[0]!.owedArrears).toBe(24000)
  settle(s, id, 'collection', s.gameDay)
  repayArrears(s)
  expect(s.company).toMatchObject({ crisisStage: 'normal', everHadArrears: true, cash: 16000 })
  expect(s.employees[0]).toMatchObject({ morale: 85, attributes: { loyalty: 71 } })
  expect(s.resignedEmployees[0]!.morale).toBe(75)
  expect(totalArrears(s)).toBe(0)
  assertInvariants(s)
})

test('salary floor, cooldown, restoration, hiring freeze and previews', () => {
  let s = shortfall()
  const before = structuredClone(s)
  expect(previewSalaryCut(s, 0.05).employees[0]!.loyalty).toBe(65.5)
  expect(previewSalaryCut(s, 0.2).monthlySavings).toBe(54000)
  expect(computeCashRunwayDays(s)).toBe(0)
  expect(computeCashRunwayDays(createInitialState(1))).toBe(219)
  expect(s).toEqual(before)
  const cut = (commandId: string) => applyCommand(s, { type: 'cutSalaries', rate: 0.2, commandId })
  s = cut('first')
  expect(s.employees[0]).toMatchObject({ salary: 56000, morale: 59, attributes: { loyalty: 61 } })
  s.gameDay += 29
  expect(() => cut('next')).toThrow(/cooldown/)
  s.gameDay++
  s = cut('next')
  expect(s.employees[0]!.salary).toBe(49000)
  expect(totalArrears(s)).toBe(totalArrears(before))
  s = applyCommand(s, { type: 'restoreSalaries', commandId: 'restore' })
  expect(s.employees[0]!.salary).toBe(70000)
  s = applyCommand(s, { type: 'toggleHiringFreeze', enabled: true, commandId: 'freeze' })
  expect(() => applyCommand(s, { type: 'hireEmployee', candidateId: s.candidates[0]!.id, department: 'RI',
    commandId: 'hire' })).toThrow(/frozen/)
})

test('severance includes arrears, releases contacts and preserves history', () => {
  const cmd = { type: 'layoffEmployee', employeeId: 'S001', commandId: 'exit' } as const
  const poor = shortfall()
  expect(() => applyCommand(poor, cmd)).toThrow(/Insufficient/)
  const s = createInitialState(6)
  s.gameDay = 720
  Object.assign(s.employees[0]!, { owedArrears: 500, arrearsSinceDay: 720, arrearsDays: 1, enduredArrears: true })
  s.company.everHadArrears = true
  syncCrisis(s)
  expect(previewLayoff(s, 'S001')).toEqual({ severance: 70000, owedArrears: 500, totalCost: 70500, affordable: true })
  const result = applyCommand(s, cmd)
  expect(result.ledger.map(e => e.kind)).toEqual(['severance','arrearsRepayment'])
  expect(result.company.cash).toBe(2929500)
  expect(result.clients.every(c => c.primaryOwnerId !== 'S001')).toBe(true)
  expect(result.resignedEmployees[0]!.owedArrears).toBe(0)
  expect(result.employees[0]!.morale).toBe(70)
})

test('salvage uses purchase age, can only post once and leaves maintenance replayable', () => {
  const s = applyCommand(createInitialState(1), { type: 'buyEquipment', commandId: 'bar', floorId: 1,
    installation: { type: 'coffeeBar', slotId: 'coffee-1' } })
  payMonthly(s, s.gameDay = 30)
  expect(previewSellEquipment(s, 'bar').salvage).toBe(51200)
  const cmd = { type: 'sellEquipment', commandId: 'sale', equipmentId: 'bar' } as const
  const result = applyCommand(s, cmd)
  expect(result.company.cash).toBe(s.company.cash + 51200)
  expect(result.equipment).toEqual([])
  expect(() => applyCommand(result, { ...cmd, commandId: 'again' })).toThrow()
  expect(applyCommand(result, cmd)).toBe(result)
  validateSave({ ...result, schemaVersion: 6, saveId: 'sale', revision: 1, gameVersion: '1.2A' })
})

test('a second trait modifies cuts and bonuses without replacing the original specialty', () => {
  const s = createInitialState(25)
  const e = s.employees[0]!
  e.traits = ['T02', 'T16']
  expect(previewSalaryCut(s, 0.1).employees[0]!.morale).toBe(71)
  e.traits = ['T02', 'T15']
  expect(previewSalaryCut(s, 0.1).employees[0]!.morale).toBe(69)
  e.traits = ['T02', 'T24']
  const bonus = applyCommand(s, { type: 'grantSpotRaiseOrBonus', mode: 'bonus', employeeId: e.id, commandId: 'bonus' })
  expect(bonus.employees[0]).toMatchObject({ trait: 'T02', traits: ['T02','T24'], morale: 88 })
})

test('a partial payroll can be saved and replayed without charging the same month twice', () => {
  const s = shortfall()
  const resumed = validateSave({ ...s, schemaVersion: 6, saveId: 'debt', revision: 3, gameVersion: '1.2A' })
  const before = structuredClone(resumed)
  payMonthly(resumed, resumed.gameDay)
  expect(resumed).toEqual(before)
  expect(resumed.ledger.filter(e => e.kind === 'payroll' && e.day === 240)
    .reduce((sum, entry) => sum + entry.amount, 0)).toBe(126500)
  expect(resumed.company.cash).toBe(-140500)
})

test('the final layoff stops time even with positive cash and leaves the workstation available', () => {
  let s = applyCommand(createInitialState(5), { type: 'buyEquipment', commandId: 'desk', floorId: 1,
    installation: { type: 'ergonomic', slotId: 'desk-1', employeeId: 'S001' } })
  for (const { id } of s.employees) {
    s = applyCommand(s, { type: 'layoffEmployee', employeeId: id, commandId: 'exit-' + id })
    expect(s.company.status).toBe(s.employees.length ? 'operating' : 'bankrupt')
  }
  expect(s.company.cash).toBeGreaterThan(0)
  expect(s.equipment[0]).toMatchObject({ employeeId: '' })
  expect(stepDay(s)).toBe(s)
  validateSave({ ...s, schemaVersion: 6, saveId: 'empty', revision: 1, gameVersion: '1.2A' })
})
