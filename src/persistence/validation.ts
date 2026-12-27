import { checkOfficeItem } from '../engine/office/placement'
import { capable } from '../engine/tasks/delegation'
import { officeActivityTypes } from '../data/events'
import { achievements } from '../data/achievements'
import { gameMonth } from '../engine/clock'
import { evaluateCompanyLevel } from '../engine/employees/career'
import { bonusPolicies, ranks } from '../data/career'
import { decor } from '../data/office'
import { balance as b } from '../data/balance'
import { assertInvariants } from '../engine/invariants'
import { check } from '../engine/economy/ledger'
import { attributes, roundWU } from '../engine/employees/attributes'
import type { SavePayload } from '../engine/types'
import { SCHEMA_VERSION } from '../engine/types'
import { events } from '../data/events'
import { specialtyLabels, negotiationLabels, renewalLabels } from '../data/specialties'
import { upgradeSchema } from './migrations'

type Rule = (x: unknown) => boolean
type Shape = Record<string, Rule>
const one = (...values: unknown[]): Rule => x => values.includes(x)
const between = (min: number, max: number, integer = false): Rule => x => typeof x === 'number' &&
  x >= min && x <= max && (!integer || Number.isSafeInteger(x))
const list = (rule: Rule): Rule => x => Array.isArray(x) && x.every(rule)
const nullable = (rule: Rule): Rule => x => x === null || rule(x)
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const shape = (fields: Shape): Rule => x => record(x) && Object.keys(x).every(k => Object.hasOwn(fields, k)) &&
  Object.entries(fields).every(([key, rule]) => rule(x[key]))
const variant = (key: string, common: Shape, options: Record<string, Shape>): Rule => x =>
  record(x) && typeof x[key] === 'string' && Object.hasOwn(options, x[key]) &&
  shape({ ...common, [key]: one(x[key]), ...options[x[key]] })(x)
const text: Rule = x => typeof x === 'string' && !!x.trim()
const bool = one(true, false)
const max = Number.MAX_SAFE_INTEGER
const nat = between(0, max, true)
const pos = between(1, max, true)
const uint = between(0, 0xffffffff, true)
const finite: Rule = Number.isFinite
const score = between(0, 100)
const bps = between(0, 10000, true)
const priority = between(0, 4, true)
const departments = Object.keys(b.workload)
const department = one(...departments)
const industry = one(...Object.keys(b.industries))
const lines = ['property', 'marine', 'liability', 'engineering']
const ids = list(text)
const template = one(...Object.keys(events))
const candidate = { specialty: one(...Object.keys(specialtyLabels)), specialtyProficiency: between(0.8, 1.3),
  id: text, name: text, salary: pos, traits: list(one(...Object.keys(b.traits))), trait: nullable(one(...Object.keys(b.traits))),
  attributes: shape(Object.fromEntries(attributes.map(a => [a, between(1, 100, a !== 'loyalty')]))) }
const event = { eventInstanceId: text, templateId: template, caseId: nullable(text), major: bool,
  targetClientId: nullable(text), targetEmployeeIds: ids, targetDepartmentIds: list(department),
  targetTaskIds: ids, createdDay: nat, dueDay: nullable(nat) }
const pending = (status: string) => shape({ ...event, status: one(status), selectedOptionId: one(null),
  resolvedDay: one(null), resolvedEffects: x => Array.isArray(x) && !x.length })
const effect: Rule = x => shape({ code: one('REP','RISK','MKT','CULT'), delta: finite })(x) ||
  shape({ code: one('CASH'), delta: between(-max,max,true) })(x) ||
  shape({ code: one('TR','MOR','FAT','WU','PP','quality','delayDays','restDays','recheckDays','salaryBps',
    'revenueBps','agreedFee'), targetId: text, delta: finite })(x)
const closed = { closedDay: nat }
const task = variant('status', {
  id: text, caseId: text, clientId: text, policyId: nullable(text), placementId: nullable(text), department,
  type: text, priority, createdDay: nat, sequence: pos, dueDay: nat, complexity: between(...b.complexity),
  requiredWU: x => finite(x) && Number(x) > 0, completedWU: between(0,max),
  contributions: list(shape({ employeeId: text, wu: between(0.01,b.staff.maxWU), quality: score })),
  serviceCall: x => x === undefined || bool(x),
  returnToOwner: x => x === undefined || bool(x),
  delegateId: x => x === undefined || text(x),
  delegationK: x => x === undefined || between(0.55,1)(x),
  delegationEffectsApplied: x => x === undefined || bool(x),
  assignedEmployeeIds: ids, qualityModifier: finite, successModifier: between(-1,1),
  agreedFee: x => x === undefined || nat(x),
  revenueBps: x => x === undefined || bps(x),
}, { queued: {}, inProgress: {}, waiting: { reason: one('client','insurer','market','documents','delay'),
  reviewDay: nat }, completed: closed, cancelled: closed })
const ce = { policyId: text, term: pos }
const settlement = { settlementKey: text, settledDay: nat }
const ar = { receivableId: text }
const expense = { sourceId: text }
const slot: Rule = x => text(x) && /^(desk-[1-9]\d*|coffee-[12]|itSystem|meetingRoom|claimRoom)$/.test(String(x))
const desk = { slotId: slot, employeeId: (x: unknown) => x === '' || text(x) }
const bonus = one(...Object.keys(bonusPolicies))
const floorNumber = one(1,2,3,4)
const money = between(-max, max, true)
const decidedDay: Rule = x => x === undefined || nat(x)
const milestone = shape({ day: nat, kind: one('hired','promoted','appointed_leader','major_claim','survived_crisis'),
  detail: x => x === undefined || text(x) })
const employee = {
  careerMilestones: (x: unknown) => Array.isArray(x) && x.length <= 20 && x.every(milestone),
  baseSalary: pos, owedArrears: nat, arrearsSinceDay: nullable(nat), arrearsDays: nat, enduredArrears: bool,
  ...candidate, rank: one(...ranks.map(r => r.id)), experience: between(0,max), isDepartmentHead: bool,
  department, hiredDay: nat, fatigue: score, morale: score, exp: between(0,max),
  attendanceStatus: one('present','on_leave','sick_leave','forced_rest'), absenceStartDay: nullable(nat),
  absenceEndDay: nullable(nat), salarySatisfaction: score, delegationPressure: score,
  delegationExperience: between(0,15,true), lastDelegationDay: nullable(nat),
  growthThisMonth: between(0,b.staff.monthlyGrowthCap,true), forcedRestDay: nullable(nat),
}
const schema = shape({
  recentOfficeActivities: list(shape({ type: one(...officeActivityTypes), targetId: text, day: nat,
    params: x => record(x) && Object.values(x).every(text) })),
  pendingServiceRequests: list(shape({ clientId: text, taskId: text, createdDay: nat })),
  resignedEmployees: list(shape({ ...employee, employmentStatus: one('resigned'), resignedDay: nat,
    floorId: one(0), seatId: one('') })),
  reviewLedgerStart: nat, taskForceWins: nat, zeroBacklogStreakDays: nat,
  achievements: list(shape({ id: one(...Object.keys(achievements)), unlockedDay: pos, unlockedMonth: pos })),
  annualReviews: list(shape({ year: pos, reputation: x => x === undefined || score(x), revenue: money, expenses: money, netProfit: money,
    renewalRate: between(0,1), conversionRate: between(0,1), headcount: nat, companyLevel: between(1,5,true),
    activeClients: nat, cashEnd: money, departmentKpis: shape(Object.fromEntries(
      departments.map(d => [d, shape({ headcount: nat, completedTasks: nat })]))) })),
  schemaVersion: one(SCHEMA_VERSION), gameVersion: text, saveId: text, revision: nat, initialSeed: uint, rngState: uint,
  gameDay: nat, nextSequence: pos, speed: one(0,1,3), resumeSpeed: one(1,3), processedCommandIds: ids,
  settings: shape({ reducedMotion: bool, locale: one('zh-TW','en') }),
  company: shape({ actingDepartments: x => x === undefined || list(department)(x), ceoName: text, hiringFreeze: bool, lastSalaryCutDay: nullable(nat), everHadArrears: bool,
    negativeCashDays: nat, crisisStage: one('normal','warning','bonus_freeze','arrears','exodus'), difficulty: one('standard','challenge'), name: text, cash: between(-max,max,true), liabilities: nat, reputation: score,
    marketRelationship: score, culture: score, operationalRisk: score, marketMultiplier: between(b.market.min,b.market.max),
    crisisSinceDay: nullable(nat), status: one('operating','crisis','bankrupt') }),
  departmentPriorities: shape(Object.fromEntries(departments.map(d => [d, priority]))),
  candidates: list(shape(candidate)),
  annualBonusPolicy: bonus, lastBonusPolicy: nullable(bonus),
  employees: list(shape({ ...employee, employmentStatus: one('active'), resignedDay: one(null), floorId: pos, seatId: text })),
  clients: list(shape({ id: text, name: text, industry, size: one(...Object.keys(b.sizes)), trust: score,
    companyNameZh: text, companyNameEn: text, shortNameZh: text, shortNameEn: text, nameGenerationVersion: pos,
    primaryOwnerId: nullable(text), backupOwnerId: nullable(text), activeDelegateId: nullable(text),
    handoverStatus: one('normal','delegated','pendingHandover','needsOwner'), monthlyDelegationTrustPenalty: between(0,10,true),
    taskForce: ids, renewalStrategy: nullable(one(...Object.keys(renewalLabels))),
    riNegotiation: nullable(one(...Object.keys(negotiationLabels))),
    activePolicyIds: ids, status: one('prospect','active','lost') })),
  opportunities: list(shape({ decidedDay, id: text, clientId: text, createdDay: nat, expiresDay: nat, status: one('open','won','lost','expired'),
    difficulty: between(...b.market.difficulty), quality: score, successModifier: between(-1,1) })),
  policies: list(shape({ decidedDay, id: text, clientId: text, term: pos, lines: list(one(...lines)), premium: pos,
    commissionBps: bps, startDay: between(-b.time.daysPerYear,max,true), expiryDay: nat,
    status: one('proposal','active','expired','declined','cancelled'), clientConfirmed: bool, insurerConfirmed: bool,
    operationConfirmed: bool, placementId: nullable(text), commissionStatus: one('pending','recognizedBeforeStart','recognized'),
    renewalTaskId: nullable(text) })),
  placements: list(shape({ id: text, policyId: text, term: pos, kind: one('facultative','treaty'), mandateId: text,
    incomeEligible: bool, cededPremium: nat, brokerageBps: bps, status: one('requested','negotiating','confirmed','failed'),
    operationConfirmed: bool })),
  tasks: list(task),
  events: shape({ pending: list(pending('pending')), priorityQueue: list(pending('queued')),
    history: list(shape({ ...event, status: one('resolved'), selectedOptionId: one('A','B','C'),
      resolvedEffects: list(effect), resolvedDay: nat })),
    cooldownUntil: x => record(x) && Object.entries(x).every(([k,v]) => template(k) && nat(v)) }),
  ledger: list(variant('kind', { transactionKey: text, day: nat, amount: pos }, {
    revenue: ar, collection: ar, writeOff: ar, spotBonus: expense, payroll: expense, personnelCost: { ...expense, grossPayroll: x => x === undefined || pos(x) },
    equipmentSale: expense, severance: expense, arrearsRepayment: expense, rent: expense,
    overhead: expense, maintenance: expense, recruitment: expense, equipment: expense, expansion: expense,
    floorExpansion: expense, decor: expense, annualBonus: expense,
    eventExpense: expense, eventIncome: expense, reversal: { reversesKey: text },
  })),
  receivables: list(variant('status', { id: text, revenueKey: text, amount: nat, recognizedDay: nat, dueDay: nat,
    source: variant('kind', {}, { new: ce, renewal: ce, brokerage: { placementId: text }, fee: { serviceId: text } }) },
  { open: {}, collected: settlement, writtenOff: settlement })),
  equipment: list(variant('type', { id: text, floorId: pos, purchasedDay: nat }, {
    ergonomic: desk, dualMonitor: desk, coffeeBar: { slotId: one('coffee-1','coffee-2') },
    itSystem: { slotId: one('itSystem') }, meetingRoom: { slotId: one('meetingRoom') }, claimRoom: { slotId: one('claimRoom') },
  })),
  office: shape({ id: text, unlockedFloors: list(floorNumber), headcountCap: pos,
    placedItems: list(variant('kind', { id: text, refId: text, floor: floorNumber, x: nat, y: nat, rotation: one(0,90,180,270) },
      { equipment: { itemType: one(...Object.keys(b.equipment)) }, decor: { itemType: one(...Object.keys(decor)) } })),
    decor: list(shape({ decorId: one(...Object.keys(decor)), floor: floorNumber })), expanded: bool, floors: list(shape({ id: pos, status: one('active','locked'),
    seatIds: ids, slotIds: list(slot), departments: list(department) })) }),
  progression: shape({ level: one(1,2,3,4,5), expansionUnlocked: bool, specializationAchievement: bool,
    branches: list(shape({ department, focus: one(...lines,...Object.keys(b.industries)), floorId: pos })) }),
})

function unique(values: unknown[]) {
  check(new Set(values).size === values.length, 'Duplicate ID')
}

function references(s: SavePayload) {
  const day = s.gameDay
  for (const a of s.achievements) check(a.unlockedDay <= day && a.unlockedMonth === gameMonth(a.unlockedDay), 'Invalid unlock')
  const events = [...s.events.pending, ...s.events.priorityQueue, ...s.events.history]
  unique(events.map(e => e.eventInstanceId))
  unique(s.processedCommandIds)
  for (const table of [[...s.employees,...s.resignedEmployees,...s.candidates], s.clients,s.opportunities,s.policies,s.placements,s.tasks,s.equipment,s.office.floors])
    unique(table.map(x => x.id))
  const floor = s.office.floors[0]
  const capacity = s.office.expanded ? b.office.expandedSeats : b.office.seats
  check(floor?.id === 1 && floor.status === 'active' && floor.seatIds.length === b.office.seats, 'Invalid office')
  for (const f of s.office.floors) {
    unique(f.seatIds)
    unique(f.slotIds)
    unique(f.departments)
  }
  check(floor.slotIds.length === capacity + 5 && floor.slotIds.every(id =>
    !id.startsWith('desk-') || Number(id.slice(5)) <= capacity), 'Invalid slots')
  for (const branch of s.progression.branches) check(branch.floorId === 1, 'Locked branch')
  unique(s.employees.map(e => e.seatId))
  check(floor.departments.length === departments.length, 'Missing department')
  const staff = new Map(s.employees.map(e => [e.id,e]))
  const knownEmployee = (id: string) => staff.has(id) || s.resignedEmployees.some(e => e.id === id) || b.initial.employees.some(e => e.id === id) ||
    (/^candidate-[1-9]\d*$/.test(id) && Number(id.slice(10)) < s.nextSequence && !s.candidates.some(c => c.id === id))
  for (const e of staff.values()) check(e.hiredDay <= day && s.office.floors[e.floorId - 1]?.seatIds.includes(e.seatId) &&
    floor.departments.includes(e.department) && (e.forcedRestDay === null || e.forcedRestDay > day), 'Invalid employee')
  unique(s.office.placedItems.map(i => i.id))
  unique(s.office.placedItems.map(i => i.kind + ':' + i.refId))
  check(s.office.placedItems.length === s.equipment.length + s.office.decor.length, 'Missing office item')
  for (const item of s.office.placedItems) checkOfficeItem(s, item)
  unique(s.equipment.map(i => i.slotId))
  unique(s.equipment.flatMap(i => 'employeeId' in i && i.employeeId ? [i.employeeId] : []))
  for (const i of s.equipment) check(i.floorId === 1 && floor.slotIds.includes(i.slotId) && i.purchasedDay <= day &&
    (!('employeeId' in i) || ((!i.employeeId || staff.has(i.employeeId)) && i.slotId.startsWith('desk-'))) &&
    s.ledger.some(e => e.kind === 'equipment' && e.sourceId === i.id && e.day === i.purchasedDay &&
      e.amount === b.equipment[i.type].cost), 'Invalid equipment')
  const client = new Map(s.clients.map(c => [c.id,c]))
  const policy = new Map(s.policies.map(p => [p.id,p]))
  const tasks = new Map(s.tasks.map(t => [t.id,t]))
  const placements = new Map(s.placements.map(p => [p.id,p]))
  for (const c of s.clients) {
    const p = policy.get(c.activePolicyIds[0] ?? '')
    check(c.activePolicyIds.length === Number(c.status === 'active') &&
      (c.status !== 'active' || (p?.clientId === c.id && p.status === 'active')), 'Invalid active policy')
  }
  for (const o of s.opportunities) check(client.has(o.clientId) && o.createdDay <= day &&
    o.expiresDay > o.createdDay && (o.decidedDay === undefined ||
      o.status !== 'open' && o.decidedDay >= o.createdDay && o.decidedDay <= day), 'Invalid opportunity')
  for (const p of policy.values()) {
    unique(p.lines)
    const t = tasks.get(p.renewalTaskId ?? '')
    check((p.decidedDay === undefined || p.status === 'expired' && p.decidedDay >= p.expiryDay && p.decidedDay <= day) &&
      client.has(p.clientId) && p.lines.length && p.expiryDay - p.startDay === b.time.daysPerYear &&
      (p.status !== 'active' || (client.get(p.clientId)?.activePolicyIds[0] === p.id &&
        p.clientConfirmed && p.insurerConfirmed && p.operationConfirmed && p.startDay <= day)) &&
      (!p.renewalTaskId || (t?.type === 'renewal' && t.policyId === p.id)) &&
      (!p.placementId || placements.get(p.placementId)?.policyId === p.id), 'Invalid policy')
  }
  for (const p of placements.values()) check(policy.get(p.policyId)?.term === p.term, 'Invalid placement')
  unique(s.tasks.map(t => t.sequence))
  for (const t of tasks.values()) {
    unique(t.assignedEmployeeIds)
    check(Object.hasOwn(b.workload[t.department], t.type) && client.has(t.clientId) &&
      (!t.policyId || policy.get(t.policyId)?.clientId === t.clientId) &&
      (!t.placementId || placements.get(t.placementId)?.policyId === t.policyId) &&
      t.sequence < s.nextSequence && t.createdDay <= day && t.dueDay >= t.createdDay &&
      t.contributions.every(c => knownEmployee(c.employeeId) && roundWU(c.wu) === c.wu) &&
      (t.status === 'completed' || t.status === 'cancelled' || t.completedWU < t.requiredWU) &&
      t.completedWU <= t.requiredWU && roundWU(t.contributions.reduce((sum,c) => sum + c.wu,0)) === t.completedWU &&
      t.assignedEmployeeIds.every(id => staff.has(id) && capable(staff.get(id)!, t)) &&
      (t.status === 'inProgress') === !!t.assignedEmployeeIds.length &&
      (t.status !== 'completed' || t.completedWU === t.requiredWU) &&
      (!('closedDay' in t) || (t.closedDay >= t.createdDay && t.closedDay <= day)), 'Invalid task')
  }
  check(s.events.pending.length <= b.events.pendingLimit && (!s.events.pending.some(e => e.major) || !s.speed), 'Invalid decisions')
  for (const e of events) {
    unique(e.targetEmployeeIds)
    unique(e.targetTaskIds)
    unique(e.targetDepartmentIds)
    if (e.status === 'resolved') for (const effect of e.resolvedEffects) {
      if (effect.code === 'CASH' && effect.delta) check(s.ledger.some(entry =>
        entry.amount === Math.abs(effect.delta) && ((entry.kind === 'eventIncome' || entry.kind === 'eventExpense') &&
          entry.sourceId === e.eventInstanceId || entry.kind === 'spotBonus' && e.templateId === 'firefighter_burnout_complaint' &&
          entry.sourceId === e.targetEmployeeIds[0] && entry.day === e.resolvedDay)), 'Missing event payment')
      if ('targetId' in effect) {
        const id = effect.targetId
        const ok = effect.code === 'TR' ? client.has(id) :
          ['MOR','FAT','restDays','salaryBps','recheckDays'].includes(effect.code) ? knownEmployee(id) :
          tasks.has(id) || policy.has(id) || placements.has(id) || s.opportunities.some(o => o.id === id)
        check(ok, 'Missing event target')
        if (['agreedFee','revenueBps','salaryBps','delayDays','restDays','recheckDays'].includes(effect.code))
          check(Number.isSafeInteger(effect.delta), 'Invalid event amount')
      }
    }
    check(e.createdDay <= day && (e.dueDay === null || e.dueDay >= e.createdDay) &&
      (!e.targetClientId || client.has(e.targetClientId)) && e.targetTaskIds.every(id => tasks.has(id)) &&
      (e.status === 'resolved' ? e.resolvedDay >= e.createdDay && e.resolvedDay <= day && e.targetEmployeeIds.every(knownEmployee) :
        e.targetEmployeeIds.every(id => staff.has(id))), 'Invalid event')
  }
  check(s.progression.level === evaluateCompanyLevel(s).level &&
    (!s.progression.specializationAchievement || s.progression.expansionUnlocked), 'Inconsistent unlocks')

}

export function validateSave(input: unknown): SavePayload {
  let value: unknown
  try {
    value = upgradeSchema(input)
  } catch (cause) {
    if (cause instanceof TypeError) throw new Error('Invalid save schema', { cause })
    throw cause
  }
  check(schema(value), 'Invalid save schema')
  const save = value as SavePayload
  references(save)
  assertInvariants(save)
  return save
}
