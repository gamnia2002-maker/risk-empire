import { balance } from '../../src/data/balance'
import { events } from '../../src/data/events'
import { monthlyExpenses } from '../../src/engine/economy/payroll'
import { skill } from '../../src/engine/employees/attributes'
import { freeSeat } from '../../src/engine/employees/recruitment'
import type { simulationSession } from '../../src/engine/simulation'
import type { Department, Installation } from '../../src/engine/types'

export const strategies = ['conservative','balanced','aggressive'] as const
export type Strategy = typeof strategies[number]
type Session = ReturnType<typeof simulationSession>

export function decide(run: Session, strategy: Strategy) {
  const s = run.state
  while (s.events.pending.length) {
    const event = s.events.pending[0]!
    const id = event.eventInstanceId
    const cost = events[event.templateId].options.A.effects.find(([code]) => code === 'CASH')
    const safe = s.company.cash + (cost?.[1] ?? 0) >= monthlyExpenses(s) * (strategy === 'conservative' ? 3 : 2)
    const spend = strategy === 'aggressive' || safe && (strategy === 'balanced' || !cost || cost[1] >= -20000)
    const optionId = cost && !spend ? event.major ? 'C' : 'B' :
      strategy === 'conservative' && ['E03','E04','E05','E24'].includes(event.templateId) ? 'B' : 'A'
    run.send({ type:'resolveEvent', eventInstanceId:id, commandId:id, optionId })
  }
}

export function manage(run: Session, strategy: Strategy) {
  const s = run.state
  const aggressive = strategy === 'aggressive'
  const roster = s.office.floors[0].departments.flatMap(d => s.employees.find(e => e.department === d)?.id ?? [])
  if (!s.gameDay && strategy === 'balanced')
    run.send({ type:'assignSpecialty', employeeId:'S002', specialty:'engineering', commandId:'train-ri' })
  for (const c of s.clients) {
    const clientId = c.id
    if (c.status === 'prospect' && !c.riNegotiation)
      run.send({ type:'setRiNegotiation', commandId:'ri-' + clientId, clientId,
        stance: aggressive ? 'aggressive_terms' : strategy === 'balanced' ? 'capacity_push' : 'conservative_panel' })
    if (c.status === 'active' && !c.renewalStrategy)
      run.send({ type:'setRenewalStrategy', commandId:'renew-' + clientId, clientId,
        strategy: aggressive ? 'restructure_market' : strategy === 'balanced' ? 'risk_engineering' : 'defend_price' })
    if (c.status !== 'lost' && !c.taskForce.length && (c.industry === 'semiconductor' || c.size === 'large'))
      run.send({ type:'assignTaskForce', commandId:'team-' + clientId, clientId, employeeIds:roster })
  }
  const reserve = aggressive ? 1 : strategy === 'balanced' ? 2 : 3
  const budget = () => s.company.cash - reserve * monthlyExpenses(s)
  const count = (d: Department) => s.employees.filter(e => e.department === d).length
  const backlog = (d: Department) => s.tasks.reduce((n,t) =>
    n + (t.department === d && !('closedDay' in t) ? t.requiredWU - t.completedWU : 0), 0)
  function hire(department: Department) {
    const candidate = [...s.candidates].sort((a,b) =>
      skill({ ...b, department }) - skill({ ...a, department }))[0]
    if (candidate && freeSeat(s) && budget() >= candidate.salary * (reserve * 1.15 + 0.5))
      run.send({ type:'hireEmployee', commandId:'hire-' + candidate.id, candidateId:candidate.id, department })
  }
  function buy(installation: Installation) {
    const spec = balance.equipment[installation.type]
    if (budget() >= spec.cost + reserve * spec.maintenance && !s.equipment.some(i => i.slotId === installation.slotId))
      run.send({ type:'buyEquipment', floorId:1, commandId:'buy-' + installation.slotId, installation })
  }
  if (s.progression.expansionUnlocked && !s.office.expanded && strategy !== 'conservative' &&
    s.company.cash >= balance.office.expansionCost + 3 * monthlyExpenses(s,true))
    run.send({ type:'expandOffice', floorId:1, commandId:'expand' })
  if (strategy === 'conservative') {
    if (s.gameDay === 0) run.send({ type:'setDepartmentPriority', department:'CE', priority:1, commandId:'retention' })
    if (count('CE') < 2 && backlog('CE') > 100) hire('CE')
    return
  }
  if (aggressive && !s.gameDay) { hire('CE'); hire('CE') }
  if (count('CE') < (aggressive ? 7 : 5) && (aggressive || backlog('CE') > 60 * count('CE'))) hire('CE')
  if (backlog('Operation') > 80 * count('Operation') || aggressive && count('Operation') < 2) hire('Operation')
  if (backlog('RI') > 120 * count('RI')) hire('RI')
  if (backlog('Claim') > 160 * count('Claim')) hire('Claim')
  buy({ type:'coffeeBar', slotId:'coffee-1' })
  if (aggressive || s.gameDay >= 90) buy({ type:'itSystem', slotId:'itSystem' })
  if (aggressive || s.gameDay >= 180 && budget() > 500000) buy({ type:'meetingRoom', slotId:'meetingRoom' })
  if (aggressive) buy({ type:'claimRoom', slotId:'claimRoom' })
}
