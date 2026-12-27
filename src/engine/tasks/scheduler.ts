import { completeDelegation, present, serviceTeam } from './delegation'
import { balance } from '../../data/balance'
import { mentorshipPairs } from '../employees/career'
import { synergy } from '../brokerage'
import { getDepartmentLeaderSummary } from '../employees/leader'
import { teamEffects, hasTrait, modifier } from '../employees/traits'
import { clamp, roundWU } from '../employees/attributes'
import { dailyCapacity, quality, updateEmployee } from '../employees/productivity'
import type { GameState, Task, Employee } from '../types'
import { transition } from './taskMachine'

export function queueTasks(s: GameState, day: number) {
  for (const t of s.tasks) {
    if (t.status === 'waiting' && t.reviewDay <= day || t.status === 'inProgress') transition(t, { status: 'queued' })
  }
  return s.tasks.filter(t => t.status === 'queued' && t.createdDay <= day).sort((a, b) =>
    a.priority - b.priority || a.dueDay - b.dueDay || a.sequence - b.sequence)
}

export function assignWork(s: GameState, tasks: Task[], day: number) {
  const juniors = new Set(mentorshipPairs(s).map(p => p.juniorId))
  const leaders = new Map(s.office.floors[0].departments.map(d => [d, getDepartmentLeaderSummary(s, d)]))
  const staff = s.employees.filter(e => present(e) && e.forcedRestDay !== day).map(e => ({ e, critical: false, time: 1, work: 0, load: 0 }))
  const rooms = new Map(staff.map(({ e }) => [e, s.equipment.filter(item => {
    if (item.type !== 'claimRoom' && item.type !== 'meetingRoom') return true
    const users = s.employees.filter(x => item.type === 'claimRoom' ? x.department === 'Claim' :
      x.department === 'CE' || x.department === 'RI')
    return users.indexOf(e) < balance.equipment[item.type].capacity
  })]))
  const assignments: { task: Task; e: Employee; wu: number; quality: number }[] = []
  for (const task of tasks) {
    let remaining = roundWU(task.requiredWU - task.completedWU)
    const client = s.clients.find(c => c.id === task.clientId)
    const team = client ? serviceTeam(s, task, client, staff) : staff.filter(a => a.e.department === task.department)
    if (!team.length) continue
    const k = task.delegationK ?? 1
    const speed = task.type === 'majorClaim' ? 1 + synergy(s, task.clientId, 'claim') * balance.team.claimSpeed : 1
    const capacities = team.map(({ e }) => {
      const bridge = e.department !== task.department || client?.taskForce.includes(e.id)
      return dailyCapacity(e, task, rooms.get(e)!) * k * speed * leaders.get(e.department)!.efficiencyE *
        (bridge ? modifier(e, 'bridgeWU', 1) : 1) * (team.length === 1 ? modifier(e, 'soloWU', 1) : 1) *
        (task.delegateId ? modifier(e, 'delegationWU', 1) : 1)
    })
    const demand = remaining / capacities.reduce((sum, n) => sum + n, 0)
    for (const [i, a] of team.entries()) {
      a.load += demand
      const cap = capacities[i]!
      const wu = roundWU(Math.min(remaining, cap * a.time, balance.staff.maxWU - a.work))
      if (wu <= 0) continue
      if (task.status === 'queued') transition(task, { status: 'inProgress' })
      if (task.priority <= 1 || task.type === 'majorClaim') a.critical = true
      task.assignedEmployeeIds.push(a.e.id)
      assignments.push({ task, e: a.e, wu, quality: clamp(clamp(quality(a.e, task, rooms.get(a.e)!) +
        (juniors.has(a.e.id) ? balance.career.mentorQuality : 0)) - 25 * (1 - k)) })
      a.time = wu >= roundWU(cap * a.time) ? 0 : Math.max(0, a.time - wu / cap)
      a.work = roundWU(a.work + wu)
      remaining = roundWU(remaining - wu)
    }
  }
  return { s, staff, assignments, juniors, leaders }
}

export function progressWork(plan: ReturnType<typeof assignWork>, day: number, onComplete: (task: Task) => void) {
  for (const { task, e, wu, quality } of plan.assignments) {
    if (!present(e) || !task.assignedEmployeeIds.includes(e.id)) continue
    task.completedWU = roundWU(task.completedWU + wu)
    task.contributions.push({ employeeId: e.id, wu, quality })
    if (task.completedWU === task.requiredWU) {
      transition(task, { status: 'completed', closedDay: day })
      for (const c of task.contributions) {
        const member = plan.staff.find(a => a.e.id === c.employeeId)?.e
        if (member) {
          const bonus = plan.juniors.has(member.id) ? balance.career.mentorExp : 0
          member.experience = roundWU(member.experience + c.wu * balance.staff.expPerWU * (1 + bonus + modifier(member, 'expBonus')))
        }
      }
      completeDelegation(plan.s, task)
      onComplete(task)
    }
  }
}

export function updateStaff(s: GameState, plan: ReturnType<typeof assignWork>, day: number) {
  for (const { e, load, work } of plan.staff) {
    const mentor = s.employees.filter(other => present(other) && other !== e && other.department === e.department && hasTrait(other, 'T12')).length
    const items = s.equipment.filter(i => i.type !== 'coffeeBar' ||
      s.employees.indexOf(e) < s.equipment.filter(j => j.type === 'coffeeBar').length * balance.equipment.coffeeBar.capacity)
    updateEmployee(e, day, load, work, items, mentor)
    e.morale = clamp(e.morale + plan.leaders.get(e.department)!.dailyMoodDelta)
    if (day % balance.time.daysPerMonth === 0)
      e.morale = clamp(e.morale + teamEffects(s.employees, e.department).morale)
  }
}
