import { placeOfficeItem, moveOfficeItem, rotateOfficeItem } from './office/placement'
import { englishName } from './employees/names'
import { clientDefaults } from './clients/nameGenerator'
import { beginAttendance, finishAttendance } from './employees/attendance'
import { refreshCoverage } from './tasks/delegation'
import { advanceCrisis, repayArrears, syncCrisis } from './economy/survival'
import { survivalCommand, grantPaidLeave, grantSpotRaiseOrBonus, assignBackupContact, reassignClientOwner } from './commands'
import { balance as b } from '../data/balance'
import { bonusPolicies } from '../data/career'
import { promote, appoint, evaluateCompanyLevel } from './employees/career'
import { floorSeats, assignFloor, expandFloor, purchaseDecor } from './progression/floors'
import { brokerageCommand } from './brokerage'
import type { GameCommand } from './commands'
import { closeYear } from './economy/review'
import { evaluateAchievements } from './progression/achievements'
import type { GameOptions, GameState, Task } from './types'
import { createRng } from './rng'
import { hire, newHire, reassignOrFire, refreshCandidates } from './employees/recruitment'
import { queueTasks, assignWork, progressWork, updateStaff } from './tasks/scheduler'
import { enqueue } from './tasks/taskMachine'
import { collectDue } from './economy/receivables'
import { check } from './economy/ledger'
import { payMonthly } from './economy/payroll'
import { assertInvariants } from './invariants'
import { buyEquipment, assignWorkstation } from './progression/equipment'
import { expandOffice, updateUnlocks } from './progression/unlocks'
import { addOpportunity, generateOpportunities } from './clients/acquisition'
import { scheduleRenewal, settleRenewals } from './clients/renewal'
import { complexity } from './clients/policies'
import { completeCE } from './departments/ce'
import { completeRI } from './departments/ri'
import { completeOperation } from './departments/operation'
import { accident, completeClaim } from './departments/claim'
import { evaluateEvents } from './events/eventEngine'
import { resolveEvent } from './events/eventResolver'

const { initial, time, office } = b
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x))
export function createInitialState(seed: number, options: GameOptions = {}): GameState {
  if (options.ceoName?.trim()) check(englishName(options.ceoName.trim()), 'Invalid CEO name')
  const difficulty = options.difficulty ?? 'standard'
  check(difficulty === 'standard' || difficulty === 'challenge', 'Invalid difficulty')
  const rng = createRng(seed)
  const seatIds = floorSeats(1)
  const s: GameState = {
    resignedEmployees: [], pendingServiceRequests: [], recentOfficeActivities: [],
    initialSeed: seed, rngState: seed, gameDay: 0, nextSequence: 1, speed: 1, resumeSpeed: 1,
    achievements: [], annualReviews: [], reviewLedgerStart: 0, zeroBacklogStreakDays: 0, taskForceWins: 0,
    company: { ceoName: options.ceoName?.trim() || 'CEO', crisisStage: 'normal', negativeCashDays: 0,
      everHadArrears: false, hiringFreeze: false, lastSalaryCutDay: null, name: options.companyName?.trim() || '風險事務所', difficulty,
      cash: difficulty === 'challenge' ? b.challenge.cash : initial.cash, liabilities: 0, reputation: initial.reputation,
      marketRelationship: initial.marketRelationship, culture: initial.culture, operationalRisk: initial.operationalRisk,
      marketMultiplier: b.market.initial, crisisSinceDay: null, status: 'operating' },
    departmentPriorities: { CE: 2, RI: 2, Operation: 2, Claim: 2 },
    employees: initial.employees.map((e, i) => ({ ...copy(e), traits: [...e.traits], baseSalary: e.salary, ...newHire, careerMilestones: [{ day: 0, kind: 'hired' }], hiredDay: 0, seatId: seatIds[i]! })),
    candidates: [], clients: [], opportunities: [], policies: [], placements: [], tasks: [],
    events: { pending: [], priorityQueue: [], history: [], cooldownUntil: {} },
    ledger: [], receivables: [], equipment: [],
    annualBonusPolicy: 'market', lastBonusPolicy: null,
    office: { placedItems: [], unlockedFloors: [1], headcountCap: office.seats, decor: [], id: 'HQ', expanded: false, floors: [{ id: 1, status: 'active', seatIds,
      slotIds: [...seatIds.map((_, i) => `desk-${i + 1}` as const), 'coffee-1', 'coffee-2', 'itSystem', 'meetingRoom', 'claimRoom'],
      departments: ['CE', 'RI', 'Claim', 'Operation'] }] },
    progression: { level: 1, expansionUnlocked: false, specializationAchievement: false, branches: [] },
    processedCommandIds: [], settings: { locale: 'zh-TW', reducedMotion: false },
  }
  for (const { id, industry, size, trust, renewalInDays, commissionStatus } of initial.clients) {
    const policyId = 'P' + id.slice(1)
    const data = b.industries[industry]
    s.clients.push({ taskForce: [], renewalStrategy: null, riNegotiation: null, id, ...clientDefaults(s, id, industry), industry, size, trust, status: 'active', activePolicyIds: [policyId] })
    s.policies.push({ id: policyId, clientId: id, lines: [...data.lines], term: 1, premium: data.premium,
      commissionBps: data.commissionBps, startDay: renewalInDays - time.daysPerYear, expiryDay: renewalInDays,
      status: 'active', clientConfirmed: true, insurerConfirmed: true, operationConfirmed: true,
      placementId: null, commissionStatus, renewalTaskId: null })
  }
  refreshCandidates(s, rng.next)
  for (const industry of initial.opportunityIndustries) addOpportunity(s, industry, rng.next)
  s.rngState = rng.state
  return s
}

function command(s: GameState, cmd: GameCommand) {
  const floor = s.office.floors[0]
  if ('department' in cmd) check(floor.departments.includes(cmd.department), 'Unknown department')
  const paused = s.events.pending.some(e => e.major)
  switch (cmd.type) {
    case 'setCeoName':
      check(englishName(cmd.ceoName.trim()), 'Invalid CEO name')
      s.company.ceoName = cmd.ceoName.trim()
      break
    case 'removeHead':
      if (s.company.actingDepartments) s.company.actingDepartments = s.company.actingDepartments.filter(d => d !== cmd.department)
      for (const e of s.employees) if (e.department === cmd.department) e.isDepartmentHead = false
      break
    case 'cutSalaries': case 'restoreSalaries': case 'toggleHiringFreeze': case 'layoffEmployee': case 'sellEquipment':
      survivalCommand(s, cmd)
      break
    case 'grantPaidLeave': grantPaidLeave(s, cmd.employeeId); break
    case 'grantSpotRaiseOrBonus': grantSpotRaiseOrBonus(s, cmd.employeeId, cmd.mode); break
    case 'assignBackupContact': assignBackupContact(s, cmd.clientId, cmd.employeeId); break
    case 'reassignClientOwner': reassignClientOwner(s, cmd.clientId, cmd.employeeId); break
    case 'EXPAND_FLOOR': expandFloor(s, cmd.floor); break
    case 'ASSIGN_EMPLOYEE_FLOOR': assignFloor(s, cmd.employeeId, cmd.floor); break
    case 'placeOfficeItem': placeOfficeItem(s, cmd.item); break
    case 'moveOfficeItem': moveOfficeItem(s, cmd.itemId, cmd.floor, cmd.x, cmd.y); break
    case 'rotateOfficeItem': rotateOfficeItem(s, cmd.itemId, cmd.rotation); break
    case 'buyDecor': case 'PURCHASE_DECOR': purchaseDecor(s, cmd.decorId, cmd.floor); break
    case 'PROMOTE_EMPLOYEE': promote(s, cmd.employeeId); break
    case 'appointHead': case 'ASSIGN_DEPARTMENT_HEAD': appoint(s, cmd.employeeId, cmd.department); break
    case 'SET_ANNUAL_BONUS_POLICY':
      check(Object.hasOwn(bonusPolicies, cmd.policy), '年終獎金政策無效')
      s.annualBonusPolicy = cmd.policy
      break
    case 'startNewGame':
      check(cmd.companyName.trim(), 'Empty company name')
      s.company.name = cmd.companyName.trim()
      break
    case 'togglePause': case 'setSpeed': {
      const speed = cmd.type === 'togglePause' ? (s.speed ? 0 : s.resumeSpeed) : cmd.speed
      check(!paused && [0, 1, 3].includes(speed), 'Invalid speed')
      s.speed = speed
      if (speed) s.resumeSpeed = speed
      break
    }
    case 'assignSpecialty': case 'assignTaskForce': case 'setRenewalStrategy': case 'setRiNegotiation':
      brokerageCommand(s, cmd)
      break
    case 'setReducedMotion':
      check(typeof cmd.enabled === 'boolean', 'Invalid motion setting')
      s.settings.reducedMotion = cmd.enabled
      break
    case 'setDepartmentPriority':
      check([0,1,2,3,4].includes(cmd.priority), 'Invalid priority')
      s.departmentPriorities[cmd.department] = cmd.priority
      break
    case 'assignEmployeeDepartment': reassignOrFire(s, cmd.employeeId, cmd.department); break
    case 'fireEmployee': reassignOrFire(s, cmd.employeeId); break
    case 'hireEmployee': hire(s, cmd.candidateId, cmd.department, cmd.commandId); break
    case 'buyEquipment': buyEquipment(s, cmd.floorId, cmd.installation, cmd.commandId); break
    case 'assignWorkstation': assignWorkstation(s, cmd.equipmentId, cmd.employeeId); break
    case 'expandOffice': expandOffice(s, cmd.floorId); break
    case 'resolveEvent': resolveEvent(s, cmd.eventInstanceId, cmd.optionId, cmd.employeeId); break
    default: throw new Error('Unknown command')
  }
  repayArrears(s)
  s.progression.level = evaluateCompanyLevel(s).level
  s.processedCommandIds.push(cmd.commandId)
}

function dispatch(state: GameState, cmd: GameCommand, snapshot: boolean) {
  check(cmd.commandId.trim(), 'Missing command ID')
  if (state.processedCommandIds.includes(cmd.commandId)) return state
  check(state.company.status !== 'bankrupt' || cmd.type === 'startNewGame' || cmd.type === 'resolveEvent',
    'Company bankrupt')
  const s = cmd.type === 'startNewGame' ? createInitialState(cmd.seed, cmd) : snapshot ? copy(state) : state
  command(s, cmd)
  if (snapshot) assertInvariants(s)
  return s
}

export function applyCommand(state: GameState, cmd: GameCommand) {
  return dispatch(state, cmd, true)
}

function generateWork(s: GameState, next: () => number) {
  const day = s.gameDay
  generateOpportunities(s, next)
  const monthly = (day - 1) % time.daysPerMonth === 0
  // Keep each month's service work distinct and prioritize overdue tasks.
  if (monthly) for (const t of s.tasks) {
    if (!('closedDay' in t) && (t.type === 'maintenance' || t.type === 'administration') &&
      t.dueDay < day && t.priority > 2) t.priority = 2
  }
  for (const p of s.policies) {
    if (p.status !== 'active' || p.expiryDay < day) continue
    const c = s.clients.find(x => x.id === p.clientId)!
    scheduleRenewal(s, c, p)
    if (monthly) {
      const due = day + time.daysPerMonth - 1
      for (const type of b.monthlyService) {
        if (type === 'maintenance') enqueue(s, 'CE', type, c.id, 3, day, due, complexity(c), p.id)
        else enqueue(s, 'Operation', type, c.id, 3, day, due, complexity(c), p.id)
      }
    }
    accident(s, c, p)
  }
}

function advance(s: GameState) {
  const day = ++s.gameDay
  beginAttendance(s)
  collectDue(s, day)
  repayArrears(s)
  if (!(day % time.daysPerMonth)) payMonthly(s, day)
  // Unattended ordinary decisions use the lower-intervention choice before the next work cycle.
  for (const e of s.events.pending) if (!e.major && e.dueDay !== null && e.dueDay <= day)
    resolveEvent(s, e.eventInstanceId, 'B')
  repayArrears(s)
  advanceCrisis(s)
  if (!s.employees.length) {
    s.progression.level = evaluateCompanyLevel(s).level
    closeYear(s)
    return
  }
  const rng = createRng(s.rngState)
  const start = s.tasks.length
  generateWork(s, rng.next)
  const queue = queueTasks(s, day)
  const continuingClaims = queue.filter(t => t.department === 'Claim' && t.createdDay === day - 1)
  const plan = assignWork(s, queue, day)
  const done: Task[] = []
  progressWork(plan, day, t => done.push(t))
  for (const t of done) {
    switch (t.department) {
      case 'CE': completeCE(s, t, rng.next); break
      case 'RI': completeRI(s, t, rng.next); break
      case 'Claim': completeClaim(s, t); break
      case 'Operation': completeOperation(s, t, rng.next); break
    }
  }
  settleRenewals(s, rng.next)
  if ((day - 1) % time.daysPerMonth === 0) for (const e of s.employees) e.growthThisMonth = 0
  updateStaff(s, plan, day)
  refreshCoverage(s)
  finishAttendance(s)
  const changes = s.tasks.slice(start).concat(done.filter(t => t.type === 'confirmation' && !!t.placementId))
  changes.push(...continuingClaims.filter(t => t.status === 'inProgress'))
  evaluateEvents(s, changes, rng.next)
  syncCrisis(s)
  if (!(day % time.daysPerMonth)) {
    refreshCandidates(s, rng.next)
    updateUnlocks(s)
  } else s.progression.level = evaluateCompanyLevel(s).level
  s.rngState = rng.state
  if (day % time.daysPerYear === 0) closeYear(s)
  s.zeroBacklogStreakDays = s.tasks.some(t => !('closedDay' in t) && t.dueDay < day)
    ? 0 : s.zeroBacklogStreakDays + 1
  evaluateAchievements(s)
}

export function stepDay(state: GameState): GameState {
  if (!state.speed || state.company.status === 'bankrupt') return state
  const s = copy(state)
  advance(s)
  assertInvariants(s)
  return s
}

// Batch runs own one mutable snapshot. The same command and day reducers avoid copying years of history each tick.
export function simulationSession(seed: number, options?: GameOptions) {
  let state = createInitialState(seed, options)
  return {
    get state() { return state },
    send(cmd: GameCommand) { state = dispatch(state, cmd, false) },
    tick() { if (state.speed && state.company.status !== 'bankrupt') advance(state) },
  }
}
