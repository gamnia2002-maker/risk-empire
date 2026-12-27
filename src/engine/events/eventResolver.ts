import { modifier } from '../employees/traits'
import { grantPaidLeave, grantSpotRaiseOrBonus, reassignClientOwner } from '../commands'
import { present } from '../tasks/delegation'
import { events } from '../../data/events'
import { balance as b } from '../../data/balance'
import type { EventEffect, EventOptionId, GameState, Task } from '../types'
import { check, post, rate } from '../economy/ledger'
import { clamp, roundWU } from '../employees/attributes'
import { enqueue, transition } from '../tasks/taskMachine'
import { createRng } from '../rng'

function delay(task: Task, day: number, days: number) {
  if (task.status === 'waiting') task.reviewDay += days
  else {
    if (task.status === 'queued') transition(task, { status: 'inProgress' })
    transition(task, { status: 'waiting', reason: 'delay', reviewDay: day + days + 1 })
  }
}

export function resolveEvent(s: GameState, id: string, option: EventOptionId, employeeId?: string) {
  const queue = s.events
  const event = queue.pending.find(e => e.eventInstanceId === id)
  check(event && event.status === 'pending' && !queue.history.some(e => e.eventInstanceId === id), 'Invalid decision')
  const template = events[event.templateId]
  check(Object.hasOwn(template.options, option), 'Invalid option')
  const effects: EventEffect[] = []
  const rng = createRng(s.rngState)
  const day = s.gameDay
  const client = s.clients.find(c => c.id === event.targetClientId)
  const task = s.tasks.find(t => t.id === event.targetTaskIds[0])
  if (event.templateId === 'firefighter_burnout_complaint') {
    const e = s.employees.find(x => x.id === event.targetEmployeeIds[0])!
    if (option === 'A' && present(e)) grantPaidLeave(s, e.id)
    else if (option === 'C') {
      const before = s.company.cash
      grantSpotRaiseOrBonus(s, e.id, 'bonus')
      effects.push({ code: 'CASH', delta: s.company.cash - before })
    }
    else {
      e.delegationPressure = clamp(e.delegationPressure - 20)
      for (const c of s.clients) if (c.backupOwnerId === e.id) c.backupOwnerId = null
    }
  }
  if (event.templateId === 'resigned_client_reassignment' && client?.status === 'active' && !client.primaryOwnerId) {
    const team = s.employees.filter(e => present(e) && e.department === 'CE')
    const recommended = team.find(e => e.id === client.backupOwnerId) ?? team[0]
    const chosen = option === 'A' ? recommended?.id : employeeId
    if (chosen) reassignClientOwner(s, client.id, chosen)
  }
  let consulting: Task | undefined
  for (const [code, min, max = min, target] of template.options[option]!.effects) {
    const delta = min === max ? min : min + Math.floor(rng.next() * (1 + max - min))
    switch (code) {
      case 'CASH': {
        const kind = delta < 0 ? 'eventExpense' : 'eventIncome'
        check(post(s, { kind, sourceId: id, day, transactionKey: kind + ':' + id, amount: Math.abs(delta) }), 'Repeated payment')
        effects.push({ code, delta })
        break
      }
      case 'REP': case 'RISK': case 'MKT': case 'CULT': {
        const field = ({ REP: 'reputation', RISK: 'operationalRisk', MKT: 'marketRelationship', CULT: 'culture' } as const)[code]
        s.company[field] = clamp(s.company[field] + delta)
        effects.push({ code, delta })
        break
      }
      case 'TR':
        check(client, 'Missing client')
        client.trust = clamp(client.trust + delta)
        effects.push({ code, delta, targetId: client.id })
        break
      case 'MOR': case 'FAT': case 'salaryBps': case 'restDays': case 'recheckDays':
        for (const e of s.employees.filter(e => target ? e.department === target : event.targetEmployeeIds.includes(e.id))) {
          if (code === 'MOR') e.morale = clamp(e.morale + delta * (delta < 0 ? modifier(e, 'eventLoss', 1) : 1))
          if (code === 'FAT') e.fatigue = clamp(e.fatigue + delta)
          if (code === 'salaryBps') {
            e.salary += rate(e.salary, delta)
            e.baseSalary += rate(e.baseSalary, delta)
          }
          if (code === 'restDays') e.forcedRestDay = day + delta
          if (code === 'recheckDays') queue.cooldownUntil[event.templateId] = day + delta
          effects.push({ code, delta, targetId: e.id })
        }
        break
      case 'WU': {
        check(task, 'Missing work')
        let work = task
        if (target !== task.department) {
          const due = Math.max(day, task.dueDay)
          if (target === 'consulting') work = consulting = enqueue(s, 'CE', 'consulting', task.clientId, 2, day, due)
          else if (target === 'CE') work = enqueue(s, 'CE', 'maintenance', task.clientId, task.priority, day, due)
          else work = enqueue(s, 'Operation', 'administration', task.clientId, task.priority, day, due)
          work.caseId = id
          work.requiredWU = delta
        } else work.requiredWU = roundWU(Math.max(task.completedWU + 0.01, task.requiredWU + delta))
        effects.push({ code, delta, targetId: work.id })
        break
      }
      case 'agreedFee':
        check(consulting, 'Missing service')
        consulting.agreedFee = delta
        effects.push({ code, delta, targetId: consulting.id })
        break
      case 'delayDays': {
        check(task, 'Missing schedule')
        if (target === 'otherCE') task.priority = 1
        const affected = target === 'otherCE' ? s.tasks.filter(t => t !== task && t.department === 'CE' &&
          !('closedDay' in t)) : [task]
        for (const t of affected) {
          if (target === 'deadline') t.dueDay += delta
          else delay(t, day, delta)
          effects.push({ code, delta, targetId: t.id })
        }
        break
      }
      case 'PP': case 'quality': case 'revenueBps': {
        check(task, 'Missing case')
        const o = s.opportunities.find(o => o.id === task.caseId)
        if (code === 'revenueBps') {
          check(task.type === 'renewal' && s.policies.some(p => p.id === task.policyId &&
            p.status === 'active' && p.clientConfirmed), 'No renewal mandate')
          task.revenueBps = 10000 + delta
        } else if (code === 'quality') task.qualityModifier += delta
        else (o ?? task).successModifier += delta / 100
        effects.push({ code, delta, targetId: code === 'PP' && o ? o.id : task.id })
        break
      }
    }
  }
  s.rngState = rng.state
  queue.pending = queue.pending.filter(x => x !== event)
  queue.history.push({ ...event, status: 'resolved', selectedOptionId: option, resolvedEffects: effects, resolvedDay: day })
  while (queue.pending.length < b.events.pendingLimit && queue.priorityQueue.length)
    queue.pending.push({ ...queue.priorityQueue.shift()!, status: 'pending' })
  if (event.major && !queue.pending.some(e => e.major)) s.speed = s.resumeSpeed
}
