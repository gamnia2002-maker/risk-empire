import { getDepartmentLeaderSummary } from '../../src/engine/employees/leader'
import { expect, test } from 'vitest'
import { applyCommand, createInitialState, stepDay } from '../../src/engine/simulation'
import { grantPaidLeave, grantSpotRaiseOrBonus, assignBackupContact, reassignClientOwner } from '../../src/engine/commands'
import { beginAttendance, finishAttendance, startAbsence } from '../../src/engine/employees/attendance'
import { deriveEmployeeMood, isAbnormalMood, retentionRisk } from '../../src/engine/employees/mood'
import { dailyCapacity, quality } from '../../src/engine/employees/productivity'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { assignWork, progressWork, queueTasks } from '../../src/engine/tasks/scheduler'
import { completeDelegation, refreshCoverage, requestClientCall } from '../../src/engine/tasks/delegation'
import { assertInvariants } from '../../src/engine/invariants'
import { payMonthly } from '../../src/engine/economy/payroll'
import { validateSave } from '../../src/persistence/validation'
import { createClock } from '../../src/engine/clock'
import type { GameState } from '../../src/engine/types'

function setup() {
  const s = createInitialState(23)
  const owner = s.employees[0]!
  const backup = s.employees[1]!
  const client = s.clients[0]!
  const t = enqueue(s, 'CE', 'maintenance', client.id, 1, 0, 8)
  t.requiredWU = 30
  assignBackupContact(s, client.id, backup.id)
  startAbsence(s, owner, 'on_leave', 4)
  return { s, owner, backup, client, t }
}
function work(s: GameState) {
  progressWork(assignWork(s, queueTasks(s, s.gameDay), s.gameDay), s.gameDay, () => {})
  refreshCoverage(s)
}
const reload = (s: GameState) => validateSave(JSON.parse(JSON.stringify({
  ...s, schemaVersion: 6, saveId: 'test', revision: 1, gameVersion: '1.1.0',
})))

test('VIP backup scales capacity and quality and resumes across saves', () => {
  const { s, backup, t, client } = setup()
  work(s)
  expect(t.delegationK).toBe(0.95)
  expect(client.activeDelegateId).toBe(backup.id)
  expect(t.completedWU).toBeCloseTo(dailyCapacity(backup,t) * 0.95 * getDepartmentLeaderSummary(s, backup.department).efficiencyE, 2)
  expect(t.contributions[0]!.quality).toBeCloseTo(quality(backup,t,[]) - 1.25)
  const saved = reload(s)
  work(saved)
  work(s)
  expect(saved.tasks).toEqual(s.tasks)
})

test.each([0.9,0.75,0.55])('absent backup falls through to K=%f', k => {
  const { s, backup, t, owner } = setup()
  startAbsence(s, backup, 'sick_leave', 2)
  const coworker = s.employees[2]!
  if (k !== 0.55) {
    coworker.department = 'CE'
    coworker.specialty = k === 0.9 ? owner.specialty : 'industrial_mfg'
  }
  work(s)
  expect(t.delegateId).toBe(coworker.id)
  expect(t.delegationK).toBe(k)
})

test('busy coworkers leave one open request across retries and duplicate calls', () => {
  const { s, client, t } = setup()
  for (const [d,type] of [['RI','riskReview'],['Operation','administration'],['Claim','majorClaim']] as const) {
    const busy = enqueue(s,d,type,'C002',0,0,8)
    busy.requiredWU = 100
  }
  enqueue(s,'CE','maintenance',client.id,1,0,8)
  work(s)
  work(s)
  expect(s.pendingServiceRequests).toHaveLength(1)
  expect(s.recentOfficeActivities.filter(a => a.type === 'client_owner_absent_call')).toHaveLength(1)
  expect(t.completedWU).toBe(0)
  client.status = 'lost'
  refreshCoverage(s)
  expect(s.pendingServiceRequests).toHaveLength(0)
})

test('delegate illness preserves work and returning owner takes over', () => {
  const { s, t, backup, owner, client } = setup()
  work(s)
  const prior = t.completedWU
  startAbsence(s, backup, 'sick_leave', 2)
  expect(t.assignedEmployeeIds).toEqual([])
  expect(t.completedWU).toBe(prior)
  work(s)
  expect(t.delegateId).not.toBe(backup.id)
  expect(t.completedWU).toBeGreaterThan(prior)
  s.gameDay = 4
  beginAttendance(s)
  work(s)
  expect(t.delegateId).toBeUndefined()
  expect(t.contributions.at(-1)?.employeeId).toBe(owner.id)
  expect(client.handoverStatus).toBe('normal')
})

test('departure archives payroll and task history and permits a new owner', () => {
  const initial = createInitialState(2)
  const hire = initial.candidates[0]!.id
  const full = applyCommand(initial, { type: 'hireEmployee', department: 'CE', candidateId: hire, commandId: 'hire' })
  full.gameDay = 30
  payMonthly(full,30)
  enqueue(full,'CE','consulting','C001',1,30,50)
  work(full)
  const s = applyCommand(full, { type: 'fireEmployee', employeeId: 'S001', commandId: 'leave' })
  expect(s.resignedEmployees[0]).toMatchObject({ id: 'S001', resignedDay: 30, floorId: 0, seatId: '' })
  expect(s.tasks[0]!.contributions[0]!.employeeId).toBe('S001')
  expect(s.clients[0]!.handoverStatus).toBe('needsOwner')
  expect(s.events.pending[0]!.templateId).toBe('resigned_client_reassignment')
  reassignClientOwner(s,'C001',hire)
  expect(s.clients[0]!.primaryOwnerId).toBe(hire)
  s.gameDay = 60
  payMonthly(s,60)
  expect(s.ledger.filter(x => x.kind === 'payroll' && x.sourceId === 'S001')).toHaveLength(1)
  expect(reload(s).resignedEmployees).toEqual(s.resignedEmployees)
})

test('completed effects survive reload exactly once and pressure decays on idle days', () => {
  const { s, t, backup } = setup()
  t.requiredWU = 1
  backup.fatigue = 10
  work(s)
  expect(backup.fatigue).toBeCloseTo(12.2)
  finishAttendance(s)
  expect(backup.delegationPressure).toBeCloseTo(4.3)
  expect(backup.delegationExperience).toBe(1)
  const loaded = reload(s)
  completeDelegation(loaded, loaded.tasks[0]!)
  expect(loaded.employees).toEqual(s.employees)
  loaded.gameDay++
  finishAttendance(loaded)
  expect(loaded.employees[1]!.delegationPressure).toBeCloseTo(1.3)
})

test('Operation cannot cover specialist work', () => {
  const { s, backup } = setup()
  startAbsence(s,backup,'on_leave',2)
  startAbsence(s,s.employees[2]!,'on_leave',2)
  const ri = enqueue(s,'RI','riskReview','C001',0,0,5)
  const claim = enqueue(s,'Claim','majorClaim','C001',0,0,5)
  work(s)
  expect([ri.completedWU,claim.completedWU]).toEqual([0,0])
})

test('all absent yields zero output and stale plans cannot advance work', () => {
  const { s, t } = setup()
  const plan = assignWork(s,[t],0)
  for (const e of s.employees) startAbsence(s,e,'on_leave',3)
  progressWork(plan,0,() => {})
  expect(stepDay(s).tasks.every(t => !t.completedWU && !t.assignedEmployeeIds.length)).toBe(true)
  t.assignedEmployeeIds.push('S001')
  expect(() => assertInvariants(s)).toThrow()
})

test('speed only affects elapsed wall time during delegation', () => {
  function run(speed: 1 | 3) {
    let { s } = setup()
    createClock().advance(60000 / speed,speed,() => { s = stepDay(s) })
    return s
  }
  expect(run(1)).toEqual(run(3))
})

test('CEO paid leave, permanent raise and same-day idempotent spot bonus', () => {
  const s = createInitialState(1)
  const e = s.employees[0]!
  Object.assign(e,{ fatigue: 60, morale: 40, delegationPressure: 50, salarySatisfaction: 40 })
  grantPaidLeave(s,e.id)
  grantPaidLeave(s,e.id)
  expect(e).toMatchObject({ fatigue:42, morale:48, delegationPressure:35, absenceStartDay:0, absenceEndDay:2 })
  const risk = retentionRisk(e)
  grantSpotRaiseOrBonus(s,e.id,'raise')
  expect(e.salary).toBe(75500)
  expect(retentionRisk(e)).toBeLessThan(risk)
  grantSpotRaiseOrBonus(s,e.id,'bonus')
  grantSpotRaiseOrBonus(s,e.id,'bonus')
  expect(e).toMatchObject({ salarySatisfaction:70, morale:66 })
  expect(reload(s).ledger).toMatchObject([{ amount:22650, transactionKey:'spot-bonus:S001:d0' }])
})

test('pressure, fatigue and satisfaction respect mood priority', () => {
  const s = createInitialState(1)
  const e = s.employees[0]!
  for (const [morale, fatigue, salarySatisfaction, delegationPressure, expected] of [
    [15,95,10,90,'resignation_risk'], [65,85,40,75,'burnout'], [65,75,40,70,'salary_unhappy'],
    [65,75,75,70,'frustrated'], [65,70,75,30,'tired'], [90,15,80,0,'happy'], [60,10,80,0,'calm'],
  ] as const) {
    Object.assign(e,{ morale,fatigue,salarySatisfaction,delegationPressure })
    const mood = deriveEmployeeMood(e,s)
    expect(mood).toBe(expected)
    expect(isAbnormalMood(mood)).toBe(!['happy','calm'].includes(expected))
  }
  enqueue(s,'CE','consulting','C001',1,0,10)
  work(s)
  expect(deriveEmployeeMood(e,s)).toBe('focused')
})

test('penalties cap at ten per client and reset next month', () => {
  const { s, t, client, backup } = setup()
  s.gameDay = 20
  backup.delegationExperience = 15
  t.requiredWU = 1
  const trust = client.trust
  for (let i = 0; i < 3; i++) enqueue(s,'CE','maintenance',client.id,1,0,8).requiredWU = 1
  work(s)
  expect(t.delegationK).toBe(1)
  expect(client.trust).toBe(trust - 10)
  expect(backup.delegationExperience).toBe(15)
  s.gameDay = 31
  beginAttendance(s)
  expect(client.monthlyDelegationTrustPenalty).toBe(0)
})

test('the same open call cannot create duplicate tasks or completion effects', () => {
  const { s, client } = setup()
  const call = requestClientCall(s, client.id)
  expect(requestClientCall(s,client.id)).toBe(call)
  s.gameDay++
  expect(requestClientCall(s,client.id)).toBe(call)
  expect(s.tasks.filter(t => t.serviceCall)).toHaveLength(1)
})

test.each([['on_leave',12],['sick_leave',8],['forced_rest',20]] as const)(
  '%s recovers fatigue once per day and ends on its exclusive end day', (status, amount) => {
    const s = createInitialState(7)
    const e = s.employees[0]!
    e.fatigue = 80
    startAbsence(s,e,status,2)
    finishAttendance(s)
    expect(e.fatigue).toBe(80 - amount)
    s.gameDay = 2
    beginAttendance(s)
    expect(e.attendanceStatus).toBe('present')
  })

test('multi-staff alert is coalesced and the feed remains bounded', () => {
  const s = createInitialState(7)
  const e = s.employees[0]!
  s.employees[1]!.department = e.department
  for (const person of s.employees.slice(0,2)) startAbsence(s,person,'on_leave',2)
  finishAttendance(s)
  expect(s.recentOfficeActivities.filter(a => a.type === 'multi_staff_absent_alert')).toHaveLength(1)
  for (let day = 1; day <= 85; day++) {
    s.gameDay = day
    grantSpotRaiseOrBonus(s,e.id,'bonus')
  }
  expect(s.recentOfficeActivities).toHaveLength(80)
  expect(s.recentOfficeActivities[0]!.day).toBe(6)
})

test('a CEO leave covers the next production day, then the owner returns rested', () => {
  const s = createInitialState(23)
  const e = s.employees[0]!
  e.fatigue = 60
  enqueue(s, 'CE', 'maintenance', s.clients[0]!.id, 1, 0, 8).requiredWU = 30
  grantPaidLeave(s, e.id)
  const away = stepDay(s)
  expect(away.employees[0]).toMatchObject({ attendanceStatus: 'on_leave', fatigue: 30 })
  expect(away.tasks.flatMap(t => t.contributions).filter(c => c.employeeId === e.id)).toEqual([])
  const back = stepDay(away)
  expect(back.employees[0]?.attendanceStatus).toBe('present')
  expect(back.employees[0]!.fatigue).toBeLessThan(60)
})

test('VIP backup K improves from 0.95 with experience and caps at 1.00', () => {
  for (const [experience, k] of [[0, .95], [3, .98], [5, 1], [10, 1]] as const) {
    const { s, backup, t } = setup()
    backup.delegationExperience = experience
    work(s)
    expect(t.delegationK).toBeCloseTo(k)
  }
})

test('different command IDs cannot compound a same-day raise across a save', () => {
  const s = createInitialState(1)
  const raise = { type: 'grantSpotRaiseOrBonus', employeeId: s.employees[0]!.id, mode: 'raise' } as const
  const once = applyCommand(s, { ...raise, commandId: 'first' })
  const twice = applyCommand(reload(once), { ...raise, commandId: 'again' })
  expect(twice.employees[0]).toEqual(once.employees[0])
  expect(twice.employees[0]!.salary).toBe(75500)
})

test('a department transfer releases accounts without announcing a resignation', () => {
  const s = createInitialState(23)
  const employeeId = s.clients[0]!.primaryOwnerId!
  const moved = applyCommand(s, { type: 'assignEmployeeDepartment', employeeId, department: 'RI', commandId: 'transfer' })
  expect(moved.clients[0]).toMatchObject({ primaryOwnerId: null, handoverStatus: 'needsOwner' })
  expect(moved.events.pending).toEqual([])
  expect(moved.resignedEmployees).toEqual([])
  expect(moved.recentOfficeActivities).toEqual([])
})
