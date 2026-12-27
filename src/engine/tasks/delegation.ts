import type { Client, Employee, GameState, Task } from '../types'
import { clamp } from '../employees/attributes'
import { activity } from '../events/activity'
import { triggerEvent } from '../events/eventEngine'
import { check } from '../economy/ledger'
import { enqueue, taskQuality, transition } from './taskMachine'

export const present = (e: Employee) => e.employmentStatus === 'active' && e.attendanceStatus === 'present'
export const capable = (e: Employee, t: Task) => e.department === t.department ||
  t.type === 'maintenance' || t.type === 'interview' || t.type === 'administration'

type Availability = { e: Employee; time: number; critical: boolean; work: number; load: number }

const backupBase = 0.95
const proficiency = (base: number, e: Employee) => Math.min(1, base + e.delegationExperience / 100)
export const backupProficiency = (e: Employee) => proficiency(backupBase, e)

export function chooseDelegate(c: Client, t: Task, owner: Employee | undefined, staff: Availability[]) {
  let best: { e: Employee; base: number } | undefined
  for (const { e, time, critical } of staff) {
    if (!present(e) || !capable(e, t) || time <= 0 || e.id === c.primaryOwnerId) continue
    const backup = e.id === c.backupOwnerId
    if (!backup && (critical || time <= 0.30)) continue
    const base = backup ? backupBase : e.department !== t.department ? 0.55 :
      e.specialty === owner?.specialty ? 0.90 : 0.75
    if (!best || best.base < base) best = { e, base }
  }
  if (best) return { e: best.e, k: proficiency(best.base, best.e) }
}

// A repeated call reuses its task, including a call answered earlier today.
export function requestClientCall(s: GameState, clientId: string) {
  const client = s.clients.find(c => c.id === clientId && c.status !== 'lost')
  check(client, 'Unavailable client')
  const prior = s.tasks.find(t => t.clientId === clientId && t.serviceCall &&
    (t.createdDay === s.gameDay || !('closedDay' in t)))
  if (prior) return prior
  const t = enqueue(s, 'CE', 'maintenance', clientId, 1, s.gameDay, s.gameDay)
  if (s.employees.some(e => e.id === client.primaryOwnerId && present(e))) activity(s, 'call', clientId)
  t.serviceCall = true
  return t
}

function clearDelegate(t: Task) {
  delete t.delegateId
  delete t.delegationK
}

export function restoreOwner(s: GameState, c: Client) {
  const pending = s.pendingServiceRequests.find(r => r.clientId === c.id)
  if (pending || c.activeDelegateId) for (const t of s.tasks) {
    if (t.clientId !== c.id || t.department !== 'CE' || 'closedDay' in t || (!t.delegateId && pending?.taskId !== t.id)) continue
    if (t.status === 'inProgress') transition(t, { status: 'queued' })
    clearDelegate(t)
    t.returnToOwner = true
  }
  c.activeDelegateId = null
  c.handoverStatus = 'normal'
  s.pendingServiceRequests = s.pendingServiceRequests.filter(r => r.clientId !== c.id)
  activity(s, 'owner_returned_handover', c.id, { employeeId: c.primaryOwnerId! })
}

export function releaseEmployee(s: GameState, e: Employee, departed = false) {
  for (const t of s.tasks) {
    if ('closedDay' in t) continue
    if (t.assignedEmployeeIds.includes(e.id)) transition(t, { status: 'queued' })
    if (t.delegateId === e.id) clearDelegate(t)
  }
  for (const c of s.clients) {
    if (departed && c.backupOwnerId === e.id) c.backupOwnerId = null
    if (c.activeDelegateId === e.id) {
      c.activeDelegateId = null
      c.handoverStatus = c.primaryOwnerId ? 'pendingHandover' : 'needsOwner'
    }
    if (c.primaryOwnerId !== e.id) continue
    if (departed) c.primaryOwnerId = null
    if (c.status === 'lost') continue
    c.handoverStatus = departed ? 'needsOwner' : 'pendingHandover'
    if (departed && e.employmentStatus === 'resigned' && c.status === 'active') {
      activity(s, 'resigned_client_reassignment', c.id)
      triggerEvent(s, 'resigned_client_reassignment', { client: c })
    }
  }
}

export function serviceTeam(s: GameState, t: Task, c: Client, staff: Availability[]) {
  const regular = staff.filter(a => a.e.department === t.department && present(a.e))
  const admin = t.type === 'administration' && t.dueDay < s.gameDay && !regular.length
  const owner = s.employees.find(e => e.id === c.primaryOwnerId)
  // Only urgent policy upkeep and client calls need individual coverage.
  const routine = t.type === 'maintenance' && t.policyId && t.priority >= 3 && t.dueDay > s.gameDay
  clearDelegate(t)
  if (!admin) {
    if (routine || c.status === 'lost' || (owner?.department ?? 'CE') !== t.department ||
      t.type === 'acquisition' || t.type === 'proposal') return regular
    if (owner && present(owner)) {
      if (!t.serviceCall && !t.returnToOwner) return regular
      return regular.sort((a, b) => Number(b.e === owner) - Number(a.e === owner))
    }
    activity(s, 'client_owner_absent_call', c.id, { taskId: t.id })
  }
  // Overdue administrative coordination has no VIP contact or specialist work.
  const delegate = chooseDelegate(admin ? { ...c, backupOwnerId: null } : c, t, owner, staff)
  if (!delegate) {
    if (admin) return []
    if (!s.pendingServiceRequests.some(r => r.clientId === c.id))
      s.pendingServiceRequests.push({ clientId: c.id, taskId: t.id, createdDay: s.gameDay })
    c.handoverStatus = owner ? 'pendingHandover' : 'needsOwner'
    return []
  }
  if (!admin) {
    c.activeDelegateId = delegate.e.id
    c.handoverStatus = owner ? 'delegated' : 'needsOwner'
  }
  t.delegateId = delegate.e.id
  t.delegationK = delegate.k
  activity(s, 'coworker_auto_covered', c.id, { employeeId: delegate.e.id, taskId: t.id })
  return staff.filter(a => a.e === delegate.e)
}

export function completeDelegation(s: GameState, t: Task) {
  if (t.status !== 'completed' || !t.delegateId || !t.delegationK || t.delegationEffectsApplied) return
  const e = s.employees.find(x => x.id === t.delegateId)!
  const c = s.clients.find(x => x.id === t.clientId)!
  const gap = 1 - t.delegationK
  t.delegationEffectsApplied = true
  e.lastDelegationDay = s.gameDay
  e.fatigue = clamp(e.fatigue + 2 + 4 * gap)
  e.delegationPressure = clamp(e.delegationPressure + 4 + 6 * gap)
  e.delegationExperience = Math.min(15, e.delegationExperience + 1)
  const q = taskQuality(t)
  const late = s.gameDay - t.dueDay
  const delta = late >= 7 ? -8 : late > 0 ? -Math.min(5, late + 2) :
    q >= 85 ? 2 : q >= 70 ? 1 : q < 40 ? -2 : q < 55 ? -1 : 0
  const impact = Math.max(delta, c.monthlyDelegationTrustPenalty - 10)
  c.monthlyDelegationTrustPenalty += Math.max(0, -impact)
  c.trust = clamp(c.trust + impact)
}

export function refreshCoverage(s: GameState) {
  s.pendingServiceRequests = s.pendingServiceRequests.filter(r =>
    s.clients.some(c => c.id === r.clientId && c.status !== 'lost') &&
    s.tasks.some(t => t.id === r.taskId && t.status === 'queued'))
  for (const c of s.clients) if (c.activeDelegateId) {
    c.activeDelegateId = s.tasks.find(t => t.clientId === c.id && t.delegateId && t.status === 'inProgress')?.delegateId ?? null
    if (!c.activeDelegateId && c.handoverStatus === 'delegated') c.handoverStatus = 'pendingHandover'
  }
}
