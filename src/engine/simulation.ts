import { balance as b } from '../data/balance'
import type { GameCommand } from './commands'
import type { Attribute, Client, Employee, EventOptionId, GameState, Policy, Task, Trait } from './types'
import { createRng } from './rng'
import { attributes, clamp, skill } from './employees/attributes'
import { queueTasks, assignWork, progressWork, updateStaff } from './tasks/scheduler'
import { enqueue, taskQuality, transition } from './tasks/taskMachine'
import { collectDue, recognizeRevenue } from './economy/receivables'
import { check, post, rate, profitSince } from './economy/ledger'
import { monthlyExpenses, payMonthly } from './economy/payroll'
import { assertInvariants } from './invariants'

const { initial, time, office, staff } = b
const seats = (count: number) => Array.from({ length: count }, (_, i) => 'seat-' + (i + 1))
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x))
const newHire = { fatigue: initial.fatigue, morale: initial.morale, exp: 0, growthThisMonth: 0,
  forcedRestDay: null, floorId: 1 }

function recruit(s: GameState, next: () => number) {
  const traits = Object.keys(b.traits) as Trait[]
  s.candidates = Array.from({ length: staff.candidatesPerMonth }, () => {
    const id = 'candidate-' + s.nextSequence++
    const values = Object.fromEntries(attributes.map(a => [a, 1 + Math.floor(next() * 100)])) as Record<Attribute, number>
    const trait = traits[Math.floor(next() * traits.length)]!
    const salary = Math.round(Object.values(values).reduce((a, n) => a + n, 0) / attributes.length * 1000)
    return { id, name: id, attributes: values, trait, salary }
  })
}

export function createInitialState(seed: number): GameState {
  const rng = createRng(seed)
  const seatIds = seats(office.seats)
  const s: GameState = {
    initialSeed: seed, rngState: seed, gameDay: 0, nextSequence: 1, speed: 1, resumeSpeed: 1,
    company: { name: '風險帝國', cash: initial.cash, liabilities: 0, reputation: initial.reputation,
      marketRelationship: initial.marketRelationship, culture: initial.culture, operationalRisk: initial.operationalRisk,
      marketMultiplier: b.market.initial, crisisSinceDay: null, status: 'operating' },
    departmentPriorities: { CE: 2, RI: 2, Operation: 2, Claim: 2 },
    employees: initial.employees.map((e, i) => ({ ...copy(e), ...newHire, hiredDay: 0, seatId: seatIds[i]! })),
    candidates: [], clients: [], opportunities: [], policies: [], placements: [], tasks: [],
    events: { pending: [], priorityQueue: [], history: [], cooldownUntil: {} },
    ledger: [], receivables: [], equipment: [],
    office: { id: 'HQ', expanded: false, floors: [{ id: 1, status: 'active', seatIds,
      slotIds: [...seatIds.map((_, i) => `desk-${i + 1}` as const), 'coffee-1', 'coffee-2', 'itSystem', 'meetingRoom', 'claimRoom'],
      departments: ['CE', 'RI', 'Claim', 'Operation'] }] },
    progression: { level: 1, expansionUnlocked: false, specializationAchievement: false, branches: [] },
    processedCommandIds: [], settings: { locale: 'zh-TW', reducedMotion: false },
  }
  for (const { id, industry, size, trust, renewalInDays, commissionStatus } of initial.clients) {
    const policyId = 'P' + id.slice(1)
    const data = b.industries[industry]
    s.clients.push({ id, name: id, industry, size, trust, status: 'active', activePolicyIds: [policyId] })
    s.policies.push({ id: policyId, clientId: id, lines: [...data.lines], term: 1, premium: data.premium,
      commissionBps: data.commissionBps, startDay: renewalInDays - time.daysPerYear, expiryDay: renewalInDays,
      status: 'active', clientConfirmed: true, insurerConfirmed: true, operationConfirmed: true,
      placementId: null, commissionStatus, renewalTaskId: null })
  }
  recruit(s, rng.next)
  s.rngState = rng.state
  return s
}

function resolve(s: GameState, id: string, option: EventOptionId, day: number) {
  const event = s.events.pending.find(e => e.eventInstanceId === id)
  check(event && ['A','B','C'].includes(option), 'Invalid decision')
  s.events.pending = s.events.pending.filter(e => e !== event)
  s.events.history.push({ ...event, status: 'resolved', selectedOptionId: option, resolvedEffects: [], resolvedDay: day })
  s.events.cooldownUntil[event.templateId] = day + b.events.cooldownDays
  if (event.major && !s.events.pending.some(e => e.major)) s.speed = s.resumeSpeed
}

export function applyCommand(state: GameState, cmd: GameCommand): GameState {
  check(cmd.commandId.trim(), 'Missing command ID')
  if (state.processedCommandIds.includes(cmd.commandId)) return state
  const s = cmd.type === 'startNewGame' ? createInitialState(cmd.seed) : copy(state)
  const floor = s.office.floors[0]
  const employee = (id: string): Employee => {
    const e = s.employees.find(e => e.id === id)
    check(e, 'Unknown employee')
    return e
  }
  function purchase(kind: 'equipment' | 'recruitment' | 'expansion', amount: number) {
    check(s.company.cash >= amount, 'Insufficient cash')
    check(post(s, { kind, amount, day: s.gameDay, transactionKey: 'purchase:' + cmd.commandId,
      sourceId: cmd.commandId }), 'Duplicate purchase')
  }
  if ('department' in cmd) check(floor.departments.includes(cmd.department), 'Unknown department')
  const paused = s.events.pending.some(e => e.major)
  switch (cmd.type) {
    case 'startNewGame':
      check(cmd.companyName.trim(), 'Empty company name')
      s.company.name = cmd.companyName
      break
    case 'togglePause': case 'setSpeed': {
      const speed = cmd.type === 'togglePause' ? (s.speed ? 0 : s.resumeSpeed) : cmd.speed
      check(!paused && [0, 1, 3].includes(speed), 'Invalid speed')
      s.speed = speed
      if (speed) s.resumeSpeed = speed
      break
    }
    case 'setReducedMotion':
      check(typeof cmd.enabled === 'boolean', 'Invalid motion setting')
      s.settings.reducedMotion = cmd.enabled
      break
    case 'setDepartmentPriority':
      check([0,1,2,3,4].includes(cmd.priority), 'Invalid priority')
      s.departmentPriorities[cmd.department] = cmd.priority
      break
    case 'assignEmployeeDepartment': case 'fireEmployee': {
      const e = employee(cmd.employeeId)
      for (const t of s.tasks) if (t.assignedEmployeeIds.includes(e.id)) transition(t, { status: 'queued' })
      if (cmd.type === 'assignEmployeeDepartment') e.department = cmd.department
      else {
        check(!s.equipment.some(i => 'employeeId' in i && i.employeeId === e.id), 'Reassign workstation first')
        check(![...s.events.pending, ...s.events.priorityQueue].some(event =>
          event.targetEmployeeIds.includes(e.id)), 'Pending employee decision')
        s.employees = s.employees.filter(other => other !== e)
      }
      break
    }
    case 'hireEmployee': {
      const candidate = s.candidates.find(c => c.id === cmd.candidateId)
      const seatId = floor.seatIds.find(id => !s.employees.some(e => e.seatId === id))
      check(candidate && seatId, 'Candidate or seat unavailable')
      purchase('recruitment', rate(candidate.salary, staff.hiringCostBps))
      s.employees.push({ ...candidate, ...newHire, department: cmd.department, seatId, hiredDay: s.gameDay })
      s.candidates = s.candidates.filter(c => c !== candidate)
      break
    }
    case 'buyEquipment': {
      const i = cmd.installation
      check(cmd.floorId === 1 && floor.slotIds.includes(i.slotId) &&
        !s.equipment.some(item => item.slotId === i.slotId), 'Unavailable slot')
      check(Object.hasOwn(b.equipment, i.type) &&
        ('employeeId' in i) === (i.type === 'ergonomic' || i.type === 'dualMonitor'), 'Invalid equipment')
      if ('employeeId' in i) {
        employee(i.employeeId)
        check(i.slotId.startsWith('desk-') && !s.equipment.some(item => 'employeeId' in item &&
          item.employeeId === i.employeeId), 'Invalid workstation')
      } else check(i.type === 'coffeeBar' ? i.slotId.startsWith('coffee-') : i.type === i.slotId, 'Invalid installation')
      purchase('equipment', b.equipment[i.type].cost)
      s.equipment.push({ ...i, id: cmd.commandId, floorId: 1, purchasedDay: s.gameDay })
      break
    }
    case 'assignWorkstation': {
      const item = s.equipment.find(i => i.id === cmd.equipmentId)
      check(item && 'employeeId' in item && !s.equipment.some(i => i !== item && 'employeeId' in i &&
        i.employeeId === cmd.employeeId), 'Invalid workstation')
      item.employeeId = employee(cmd.employeeId).id
      break
    }
    case 'expandOffice':
      check(cmd.floorId === 1 && !s.office.expanded && s.progression.expansionUnlocked &&
        s.company.cash >= office.expansionCost + monthlyExpenses(s, true) * b.unlocks.level2.postExpansionReserveMonths,
      'Cannot expand')
      purchase('expansion', office.expansionCost)
      s.office.expanded = true
      floor.seatIds = seats(office.expandedSeats)
      for (let i = office.seats + 1; i <= office.expandedSeats; i++) floor.slotIds.push(`desk-${i}`)
      break
    case 'resolveEvent': resolve(s, cmd.eventInstanceId, cmd.optionId, s.gameDay); break
    default: throw new Error('Unknown command')
  }
  s.processedCommandIds.push(cmd.commandId)
  assertInvariants(s)
  return s
}

function generateWork(s: GameState, day: number, next: () => number) {
  for (const o of s.opportunities) if (o.status === 'open' && o.expiresDay <= day) o.status = 'expired'
  if ((day - 1) % time.daysPerMonth === 0) {
    const o = b.opportunities
    const count = clamp(Math.floor(o.base + s.company.reputation * o.perReputation +
      s.employees.filter(e => e.department === 'CE').length * o.perCE), o.min, o.max)
    for (let i = 0; i < count; i++) {
      const id = 'prospect-' + s.nextSequence++
      const industry = initial.opportunityIndustries[Math.floor(next() * initial.opportunityIndustries.length)]!
      const { small, medium, large } = b.sizes
      const roll = next() * (small.weight + medium.weight + (s.company.reputation >= b.market.largeMinReputation ? large.weight : 0))
      const size = roll < small.weight ? 'small' : roll < small.weight + medium.weight ? 'medium' : 'large'
      s.clients.push({ id, industry, size, name: id, trust: 50, activePolicyIds: [], status: 'prospect' })
      const expiresDay = day + o.lifetimeDays
      s.opportunities.push({ id: 'opp-' + id, clientId: id, createdDay: day, expiresDay, status: 'open',
        difficulty: next() * b.market.difficulty[1], quality: 0, successModifier: 0 })
      enqueue(s, 'CE', 'acquisition', id, 2, day, expiresDay, b.industries[industry].complexity * b.sizes[size].complexity)
    }
  }
  for (const p of s.policies) {
    if (p.status !== 'active' || p.expiryDay < day) continue
    const c = s.clients.find(c => c.id === p.clientId)!
    const info = b.industries[c.industry]
    const complexity = info.complexity * b.sizes[c.size].complexity
    if (!p.renewalTaskId && p.expiryDay - day <= b.opportunities.renewalLeadDays)
      p.renewalTaskId = enqueue(s, 'CE', 'renewal', c.id, 1, day, p.expiryDay, complexity, p.id).id
    if ((day - 1) % time.daysPerMonth === 0) {
      enqueue(s, 'CE', 'maintenance', c.id, 3, day, day + time.daysPerMonth - 1, complexity, p.id)
      enqueue(s, 'Operation', 'administration', c.id, 3, day, day + time.daysPerMonth - 1, complexity, p.id)
    }
    if (next() < 1 - (1 - info.annualAccident) ** (1 / time.daysPerYear)) {
      const major = next() < info.majorShare
      enqueue(s, 'Claim', major ? 'majorClaim' : 'ordinaryClaim', c.id, major ? 0 : 2, day,
        day + (major ? b.claims.majorDays : b.claims.ordinaryDays), complexity, p.id)
    }
  }
}

function expire(p: Policy, client: Client) {
  p.status = 'expired'
  client.activePolicyIds = []
  client.status = 'lost'
}

function results(s: GameState, day: number, done: Task[], next: () => number) {
  for (const t of done) {
    if (t.type === 'consulting' && t.agreedFee) recognizeRevenue(s, { kind: 'fee', serviceId: t.id }, day)
    if (t.type === 'acquisition') {
      const o = s.opportunities.find(o => o.clientId === t.clientId && o.status === 'open')
      if (o) o.quality = taskQuality(t)
    }
    if (t.type === 'renewal') {
      const check = enqueue(s, 'Operation', 'policyCheck', t.clientId, 1, day, Math.max(day, t.dueDay), t.complexity, t.policyId)
      check.caseId = t.id
    }
    if (t.type === 'policyCheck') {
      const error = b.success.error
      if (next() < clamp(error.base + error.quality * taskQuality(t), ...error.range)) {
        const fix = enqueue(s, 'Operation', 'correction', t.clientId, 1, day, Math.max(day, t.dueDay), t.complexity, t.policyId)
        fix.caseId = t.caseId
      }
    }
  }
  for (const p of [...s.policies]) {
    if (p.status !== 'active' || p.expiryDay > day) continue
    const c = s.clients.find(c => c.id === p.clientId)!
    const t = s.tasks.find(t => t.id === p.renewalTaskId)
    if (!t || t.status === 'cancelled') {
      expire(p, c)
      continue
    }
    const checks = s.tasks.filter(a => a.caseId === t.id && a.department === 'Operation')
    if (t.status !== 'completed' || !checks.some(a => a.type === 'policyCheck') ||
      checks.some(a => a.status !== 'completed')) continue
    const r = b.success.renewal
    const ce = s.employees.find(e => e.id === t.contributions[0]?.employeeId)
    const bonus = ce?.trait === 'T02' ? b.traits.T02.renewalChance : ce?.trait === 'T01' ? b.traits.T01.renewalChance : 0
    const chance = clamp(r.base + r.trust * c.trust + r.skill * (ce ? skill(ce, 'CE') : 0) +
      r.quality * taskQuality(t) + bonus + t.successModifier -
      (day > p.expiryDay ? b.opportunities.lateRenewalPenalty : 0), ...r.range)
    expire(p, c)
    if (next() >= chance) continue
    const id = 'policy-' + s.nextSequence++
    s.policies.push({ ...p, id, term: p.term + 1, status: 'active', startDay: day, expiryDay: day + time.daysPerYear,
      renewalTaskId: null, placementId: null, commissionStatus: 'pending' })
    c.status = 'active'
    c.activePolicyIds = [id]
    recognizeRevenue(s, { kind: 'renewal', policyId: id, term: p.term + 1 }, day)
  }
}

function decisions(s: GameState, day: number) {
  for (const e of s.events.pending) if (e.dueDay !== null && e.dueDay <= day) resolve(s, e.eventInstanceId, 'A', day)
  while (s.events.pending.length < b.events.pendingLimit && s.events.priorityQueue.length) {
    const e = s.events.priorityQueue.shift()!
    s.events.pending.push({ ...e, status: 'pending' })
    if (e.major) s.speed = 0
  }
}

function closeDay(s: GameState, day: number, next: () => number) {
  const c = s.company
  c.crisisSinceDay = c.cash < 0 ? c.crisisSinceDay ?? day : null
  c.status = c.crisisSinceDay === null ? 'operating' :
    day - c.crisisSinceDay >= b.finance.crisisDays ? 'bankrupt' : 'crisis'
  if (day % time.daysPerMonth) return
  recruit(s, next)
  const level = b.unlocks.level2
  if (s.progression.level === 1 && s.employees.length >= level.employees && c.reputation >= level.reputation &&
    c.cash >= office.expansionCost + monthlyExpenses(s, true) * level.postExpansionReserveMonths) {
    s.progression.level = 2
    s.progression.expansionUnlocked = true
  }
  const top = b.unlocks.level3
  const since = day - top.positiveCumulativeProfitMonths * time.daysPerMonth
  if (since >= 0 && s.progression.level === 2 && s.employees.length >= top.employees &&
    c.reputation >= top.reputation && profitSince(s, since) > 0) {
    s.progression.level = 3
    s.progression.specializationAchievement = true
  }
}

export function stepDay(state: GameState): GameState {
  if (!state.speed || state.company.status === 'bankrupt') return state
  const s = copy(state)
  const day = s.gameDay + 1
  const rng = createRng(s.rngState)
  collectDue(s, day)
  if (!(day % time.daysPerMonth)) payMonthly(s, day)
  generateWork(s, day, rng.next)
  const queue = queueTasks(s, day)
  const plan = assignWork(s, queue, day)
  const done: Task[] = []
  progressWork(plan, day, t => done.push(t))
  results(s, day, done, rng.next)
  if ((day - 1) % time.daysPerMonth === 0) for (const e of s.employees) e.growthThisMonth = 0
  updateStaff(s, plan, day)
  for (const t of done) if (t.department === 'Claim') {
    const client = s.clients.find(c => c.id === t.clientId)!
    const rules = b.claims
    const delta = rules.trustByMinQuality.find(([min]) => taskQuality(t) >= min)![1]
    const late = Math.floor(Math.max(0, day - t.dueDay) / rules.penaltyIntervalDays)
    client.trust = clamp(client.trust + delta - Math.min(rules.maxPenalty, late * rules.latePenalty))
  }
  decisions(s, day)
  closeDay(s, day, rng.next)
  s.gameDay = day
  s.rngState = rng.state
  assertInvariants(s)
  return s
}
