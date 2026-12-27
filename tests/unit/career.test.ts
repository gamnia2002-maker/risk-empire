import { getDepartmentLeaderSummary } from '../../src/engine/employees/leader'
import { expect, test } from 'vitest'
import { ranks, bonusPolicies, levels } from '../../src/data/career'
import { decor } from '../../src/data/office'
import { applyCommand, createInitialState, simulationSession } from '../../src/engine/simulation'
import { monthlyExpenses, monthlyRent, payMonthly } from '../../src/engine/economy/payroll'
import { evaluateCompanyLevel, mentorshipPairs } from '../../src/engine/employees/career'
import { dailyCapacity } from '../../src/engine/employees/productivity'
import { completeOperation } from '../../src/engine/departments/operation'
import { enqueue, taskQuality } from '../../src/engine/tasks/taskMachine'
import { assignWork, progressWork } from '../../src/engine/tasks/scheduler'
import { assertInvariants } from '../../src/engine/invariants'
import { validateSave } from '../../src/persistence/validation'

test('依序擴建，累計席次、租金及裝修費，現金不足時拒絕施工', () => {
  const run = simulationSession(1)
  const s = run.state
  const build = (floor: 2 | 3 | 4) => run.send({ type:'EXPAND_FLOOR', floor, commandId:'build' + floor })
  expect(() => build(3)).toThrow()
  build(2)
  build(2)
  expect(s.company.cash).toBe(2400000)
  expect(s.office.headcountCap).toBe(16)
  expect(monthlyExpenses(s)).toBe(450500)
  s.gameDay = 30
  payMonthly(s, 30)
  build(3)
  expect(s.office.headcountCap).toBe(32)
  expect(monthlyRent(s)).toBe(175000)
  expect(s.ledger.filter(e => e.kind === 'floorExpansion').map(e => e.transactionKey))
    .toEqual(['floor_expand_2','floor_expand_3'])
  assertInvariants(s)
  expect(() => build(4)).toThrow('現金不足')
  s.company.cash = 2100000
  build(4)
  expect(s.company.cash).toBe(0)
  expect(s.office.unlockedFloors).toEqual([1,2,3,4])
  expect(s.office.headcountCap).toBe(60)
  expect(s.office.floors.flatMap(f => f.seatIds)).toHaveLength(60)
  expect(monthlyRent(s)).toBe(295000)
})

test('新進員工依序入座，拒絕未開放或已滿的樓層', () => {
  let s = createInitialState(1)
  const move = { type:'ASSIGN_EMPLOYEE_FLOOR', employeeId:'S001', floor:2, commandId:'move' } as const
  expect(() => applyCommand(s, move)).toThrow()
  s = applyCommand(s, { type:'EXPAND_FLOOR', floor:2, commandId:'build' })
  for (const c of s.candidates.slice(0,5))
    s = applyCommand(s, { type:'hireEmployee', department:'CE', candidateId:c.id, commandId:c.id })
  const last = s.employees.at(-1)!
  expect(last.floorId).toBe(2)
  expect(() => applyCommand(s, { ...move, employeeId:last.id, floor:1 })).toThrow()
  expect(applyCommand(s, move).employees[0]?.floorId).toBe(2)
})

test('同樓層家具只扣一次款，跨樓層可重複購買，無能力或維護加成', () => {
  const cmd = { type:'PURCHASE_DECOR', floor:2, decorId:'artWall', commandId:'art' } as const
  const s = createInitialState(1)
  expect(Object.keys(decor)).toHaveLength(6)
  expect(() => applyCommand(s, cmd)).toThrow()
  const built = applyCommand(s, { type:'EXPAND_FLOOR', floor:2, commandId:'build' })
  const placed = applyCommand(built, cmd)
  expect(applyCommand(placed, cmd)).toBe(placed)
  expect(() => applyCommand(placed, { ...cmd, commandId:'retry' })).toThrow()
  const both = applyCommand(placed, { ...cmd, floor:1, commandId:'other' })
  expect(both.company.cash).toBe(built.company.cash - decor.artWall.cost * 2)
  expect(both.ledger.at(-1)?.transactionKey).toBe('decor_artWall_f1')
  expect(both.employees).toEqual(built.employees)
  expect(both.equipment).toEqual([])
  expect(monthlyExpenses(both)).toBe(monthlyExpenses(built))
  const save = { ...both, schemaVersion:7, gameVersion:'0.5.0', saveId:'test', revision:1 }
  expect(validateSave(save)).toEqual(save)
  both.office.decor.pop()
  expect(() => validateSave(save)).toThrow()
})

test('六階升遷逐級調薪並提升效率，主管須另行任命', () => {
  let s = createInitialState(1)
  const promote = () => applyCommand(s, { type:'PROMOTE_EMPLOYEE', employeeId:'S001', commandId:s.employees[0]!.rank })
  const appoint = () => applyCommand(s, { type:'ASSIGN_DEPARTMENT_HEAD', employeeId:'S001', department:'CE', commandId:'head' })
  expect(promote).toThrow()
  expect(appoint).toThrow()
  for (const rank of ranks.slice(1)) {
    const prev = s.employees[0]!
    prev.experience = rank.experience
    s = promote()
    const e = s.employees[0]!
    expect(e.rank).toBe(rank.id)
    expect(e.salary).toBeGreaterThan(prev.salary)
    expect(dailyCapacity(e)).toBeGreaterThan(dailyCapacity(prev))
    expect(e.isDepartmentHead).toBe(false)
  }
  expect(promote).toThrow()
  const t = enqueue(s, 'CE', 'proposal', 'C001', 2, 1, 20)
  const initialEfficiency = getDepartmentLeaderSummary(s, 'CE').efficiencyE
  const before = assignWork(structuredClone(s), [structuredClone(t)], 1).assignments[0]!.wu
  s = appoint()
  expect(assignWork(s, [t], 1).assignments[0]!.wu / before).toBeCloseTo(getDepartmentLeaderSummary(s, 'CE').efficiencyE / initialEfficiency)
  s = applyCommand(s, { type:'hireEmployee', commandId:'hire', department:'CE', candidateId:s.candidates[0]!.id })
  const second = s.employees.at(-1)!
  second.rank = 'department_head'
  second.experience = 1050
  s = applyCommand(s, { type:'ASSIGN_DEPARTMENT_HEAD', employeeId:second.id, department:'CE', commandId:'replace' })
  expect(s.employees.filter(e => e.isDepartmentHead).map(e => e.id)).toEqual([second.id])
  s = applyCommand(s, { type:'assignEmployeeDepartment', employeeId:second.id, department:'RI', commandId:'transfer' })
  expect(s.employees.some(e => e.isDepartmentHead)).toBe(false)
})

test('同部門帶教只對完成工作的初階同仁增加職涯經驗與核保文件品質', () => {
  function work(mentor: boolean) {
    const s = createInitialState(1)
    const junior = s.employees[3]!
    const senior = s.employees[0]!
    senior.rank = 'senior_specialist'
    if (mentor) senior.department = 'Operation'
    expect(mentorshipPairs(s)).toEqual(mentor ? [{ mentorId:senior.id, juniorId:junior.id, department:'Operation' }] : [])
    const task = enqueue(s,'Operation','policyCheck','C001',1,1,10)
    task.policyId = s.policies[0]!.id
    task.requiredWU = 5
    s.employees.reverse()
    const plan = assignWork(s, [task], 1)
    expect(junior.experience).toBe(0)
    progressWork(plan, 1, () => {})
    expect(senior.experience).toBe(0)
    completeOperation(s, task, () => 0.03)
    return { exp:junior.experience, quality:taskQuality(task), rework:s.tasks.some(t => t.type === 'correction') }
  }
  const solo = work(false)
  const coached = work(true)
  expect(coached.exp).toBeGreaterThan(solo.exp)
  expect(coached.quality).toBeGreaterThan(solo.quality)
  expect([solo.rework, coached.rework]).toEqual([true, false])
})

test.each(['conservative','market','incentive'] as const)('年終政策 %s 每年只結算一次', policy => {
  const s = applyCommand(createInitialState(1), { type:'SET_ANNUAL_BONUS_POLICY', policy, commandId:'bonus' })
  for (const day of [330,360,720]) {
    s.gameDay = day
    const before = s.employees[0]!.morale
    const cash = s.company.cash
    payMonthly(s,day)
    payMonthly(s,day)
    const yearEnd = day % 360 === 0
    expect(s.company.cash).toBe(cash - monthlyExpenses(s) - (yearEnd ? 27 * bonusPolicies[policy].bps : 0))
    expect(s.employees[0]!.morale).toBe(before + (yearEnd ? bonusPolicies[policy].morale : 0))
    expect(s.lastBonusPolicy).toBe(yearEnd ? policy : null)
  }
  expect(s.ledger.filter(e => e.kind === 'annualBonus').map(e => e.transactionKey))
    .toEqual(['annual_bonus_y1','annual_bonus_y2'])
  assertInvariants(s)
})

test('公司等級同時檢查人數、聲譽、現金與在任主管', () => {
  const s = createInitialState(1)
  const core = s.employees.slice()
  for (const target of levels.slice(1)) {
    while (s.employees.length < target.staff)
      s.employees.push({ ...core[0]!, id:'cheap' + s.employees.length, salary:1 })
    s.company.cash = target.cash
    s.company.reputation = target.reputation
    expect(evaluateCompanyLevel(s).level).toBe(target.level - 1)
    const head = core[target.heads - 1]!
    head.rank = 'department_head'
    head.isDepartmentHead = true
    expect(evaluateCompanyLevel(s).level).toBe(target.level)
    for (const key of ['cash','reputation'] as const) {
      s.company[key]--
      expect(evaluateCompanyLevel(s).checklist.filter(c => !c.met).map(c => c.key)).toEqual([key])
      s.company[key]++
    }
  }
  expect(evaluateCompanyLevel(s).checklist).toEqual([])
})
