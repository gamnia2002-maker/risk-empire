import { bonusPolicies } from '../../data/career'
import { rankIndex } from '../employees/career'
import { events } from '../../data/events'
import { balance as b } from '../../data/balance'
import type { Client, Department, Employee, EventTemplateId, GameState, PendingEvent, Task } from '../types'
import { clamp, skill } from '../employees/attributes'
import { dailyCapacity } from '../employees/productivity'
import { hasTrait, teamEffects } from '../employees/traits'

const rules = b.events
const ids = Object.keys(events) as EventTemplateId[]
type Target = { task?: Task; client?: Client; employee?: Employee }
const eligibleRaise = (e: Employee) => hasTrait(e, 'T10') || skill(e) >= rules.highSkill && e.morale < b.staff.lowMorale

function matches(s: GameState, id: EventTemplateId, { task: t, client: c, employee: e }: Target) {
  const open = t && !('closedDay' in t)
  const trigger = events[id].trigger
  switch (trigger) {
    case 'burnout': return e && e.delegationPressure >= 70 && e.attendanceStatus === 'present'
    case 'reassignment': return c?.status === 'active' && !c.primaryOwnerId
    case 'semiconductor': case 'logistics': case 'renewables': case 'manufacturing':
      return open && t.type === 'acquisition' && c?.industry === trigger &&
        (trigger !== 'semiconductor' || s.company.reputation >= rules.semiconductorReputation) &&
        s.opportunities.some(o => o.clientId === c.id && o.status === 'open')
    case 'proposal': return open && t.type === 'proposal'
    case 'renewal': return open && t.type === 'renewal'
    case 'beforeExpiry': return open && t.type === 'renewal' && t.dueDay >= s.gameDay &&
      t.dueDay - s.gameDay <= b.opportunities.renewalLeadDays
    case 'serviceBacklog': return open && t.type === 'maintenance' && t.dueDay <= s.gameDay
    case 'loyal': return c?.status === 'active' && c.trust >= rules.loyalTrust
    case 'placement': return open && t.department === 'RI'
    case 'riskReview': return open && t.type === 'riskReview'
    case 'riStaff': return e?.department === 'RI'
    case 'fab': return open && t.type === 'majorClaim' && c?.industry === 'semiconductor'
    case 'largeRenewal': return open && t.type === 'renewal' && c?.size === 'large'
    case 'audit': return open && t.type === 'policyCheck'
    case 'cargo': return open && t.type === 'majorClaim' && (c?.industry === 'semiconductor' || c?.industry === 'logistics')
    case 'fire': return open && t.type === 'majorClaim' && (c?.industry === 'semiconductor' || c?.industry === 'manufacturing')
    case 'solar': return open && t.type === 'majorClaim' && c?.industry === 'renewables'
    case 'marine': return open && t.type === 'ordinaryClaim' && c?.industry === 'logistics'
    case 'claim': return open && t.department === 'Claim'
    case 'riOverload': {
      if (e?.department !== 'RI') return false
      const demand = s.tasks.reduce((n, x) => n + (x.department === 'RI' && !('closedDay' in x) ?
        x.requiredWU - x.completedWU : 0), 0)
      return demand >= rules.riOverload * s.employees.reduce((n, x) => n + (x.department === 'RI' ? dailyCapacity(x) : 0), 0)
    }
    case 'claimBacklog': return open && t.department === 'Claim' && (t.dueDay <= s.gameDay ||
      s.tasks.some(x => x !== t && x.department === 'Claim' && !('closedDay' in x)))
    case 'jointWin': return t?.status === 'completed' && t.type === 'confirmation' && !!t.placementId &&
      s.placements.some(x => x.id === t.placementId && x.status === 'confirmed' && x.operationConfirmed)
    case 'overworked': return e && e.fatigue >= rules.overworkFatigue
    case 'documents': return open && (t.type === 'correction' || t.department === 'Operation' && t.dueDay <= s.gameDay)
    case 'poaching': return e && rankIndex(e) >= 2
    case 'retention': return e && e.morale < 50
    case 'headOffer': return e?.isDepartmentHead
    case 'yearEnd': return e && s.gameDay % b.time.daysPerYear > b.time.daysPerYear - b.time.daysPerMonth
    case 'multiFloor': return e && s.office.expanded
    case 'crowded': return e && s.employees.filter(e => e.employmentStatus === 'active').length === s.office.headcountCap
    case 'raise': return e && eligibleRaise(e)
  }
}

function targetFor(s: GameState, id: EventTemplateId, tasks: Task[]): Target | undefined {
  if (id === 'E09' || id === 'resigned_client_reassignment') {
    const client = s.clients.find(client => matches(s, id, { client }))
    return client && { client }
  }
  if (['burnout', 'riStaff', 'riOverload', 'overworked', 'raise', 'poaching', 'retention', 'headOffer',
    'yearEnd', 'multiFloor', 'crowded'].includes(events[id].trigger)) {
    const employee = s.employees.find(employee => matches(s, id, { employee }))
    return employee && { employee }
  }
  for (const task of tasks) {
    const client = s.clients.find(c => c.id === task.clientId)
    if (client && matches(s, id, { task, client })) return { task, client }
  }
}

function intervalReady(s: GameState) {
  return !s.events.pending.some(e => !e.major) &&
    !s.events.history.slice(-rules.minIntervalDays).some(e => !e.major && s.gameDay - e.createdDay < rules.minIntervalDays)
}

function departments(id: EventTemplateId, target: Target) {
  const result = new Set<Department>()
  if (target.task) result.add(target.task.department)
  if (target.employee) result.add(target.employee.department)
  for (const option of Object.values(events[id].options)) for (const [, , , d] of option.effects) {
    if (d === 'CE' || d === 'RI' || d === 'Claim' || d === 'Operation') result.add(d)
    if (d === 'consulting' || d === 'otherCE') result.add('CE')
  }
  return [...result]
}

export function triggerEvent(s: GameState, id: EventTemplateId, target = targetFor(s, id, s.tasks)) {
  const { source, major } = events[id]
  const queue = s.events
  if (!target || !matches(s, id, target)) return
  if (!major && id !== 'resigned_client_reassignment' && (!intervalReady(s) || queue.pending.length >= rules.pendingLimit ||
    (queue.cooldownUntil[id] ?? 0) > s.gameDay)) return
  const { task, employee, client } = target
  const caseId = task?.caseId ?? null
  if (id === 'resigned_client_reassignment' && [...queue.pending, ...queue.priorityQueue].some(e =>
    e.templateId === id && e.targetClientId === client?.id)) return
  if (caseId && [...queue.pending, ...queue.priorityQueue, ...queue.history].some(e =>
    e.caseId === caseId && (e.templateId === id || major && e.major))) return
  const queued = queue.pending.length >= rules.pendingLimit
  const event: PendingEvent = {
    eventInstanceId: 'event-' + s.nextSequence++, templateId: id, major, caseId,
    targetClientId: client?.id ?? null, targetEmployeeIds: employee ? [employee.id] : [],
    targetDepartmentIds: departments(id, target), targetTaskIds: task ? [task.id] : [],
    createdDay: s.gameDay, dueDay: major ? null : s.gameDay + 1, status: queued ? 'queued' : 'pending',
    selectedOptionId: null, resolvedEffects: [], resolvedDay: null,
  }
  if (source === 'management') queue.cooldownUntil[id] = s.gameDay + rules.cooldownDays
  if (major) {
    if (s.speed) s.resumeSpeed = s.speed
    s.speed = 0
  }
  if (queued) queue.priorityQueue.push(event)
  else queue.pending.push(event)
  return event
}

export function evaluateEvents(s: GameState, changes: Task[], next: () => number) {
  for (const task of changes) if (task.type === 'majorClaim' && task.createdDay === s.gameDay) {
    const client = s.clients.find(c => c.id === task.clientId)!
    const target = { task, client }
    const pool = ids.filter(id => events[id].major && matches(s, id, target))
    if (pool.length) triggerEvent(s, pool[Math.floor(next() * pool.length)]!, target)
  }
  if (!intervalReady(s)) return
  const lastRaise = s.events.history.filter(e => e.templateId === 'E24').at(-1)
  const followUp = lastRaise?.selectedOptionId === 'B' && lastRaise.resolvedDay + rules.cooldownDays <= s.gameDay
    ? lastRaise : undefined
  if (followUp) {
    const employee = s.employees.find(e => e.id === followUp.targetEmployeeIds[0])
    if (employee && triggerEvent(s, 'E24', { employee })) return
  }
  const chance = clamp(rules.dailyBase + rules.riskFactor * (s.company.operationalRisk - rules.riskCenter), ...rules.range)
  const management = next() < chance
  const candidates: { id: EventTemplateId; target: Target; weight: number }[] = []
  for (const id of ids) {
    const spec = events[id]
    if (spec.trigger === 'burnout' || spec.trigger === 'reassignment' || spec.major || (s.events.cooldownUntil[id] ?? 0) > s.gameDay) continue
    if (spec.source === 'management' && !management) continue
    const target = targetFor(s, id, spec.source === 'management' ? s.tasks :
      id === 'E18' ? changes.filter(t => t.createdDay < s.gameDay) : changes)
    if (!target) continue
    const weight = ['poaching', 'retention', 'headOffer'].includes(spec.trigger) ?
      bonusPolicies[s.lastBonusPolicy ?? 'market'].poaching : ['E19', 'E20', 'E21', 'E23'].includes(id) ?
      Math.min(...departments(id, target).map(d => teamEffects(s.employees, d).friction)) : rules.defaultWeight
    candidates.push({ id, target, weight })
  }
  if (!candidates.length) return
  let roll = next() * candidates.reduce((sum, x) => sum + x.weight, 0)
  for (const item of candidates) if ((roll -= item.weight) < 0) {
    triggerEvent(s, item.id, item.target)
    return
  }
}
