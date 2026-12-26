import { balance as b } from '../../data/balance'
import type { Client, GameState, Policy, Task } from '../types'
import { synergy } from '../brokerage'
import { clamp } from '../employees/attributes'
import { contributors } from '../employees/traits'
import { enqueue, taskQuality } from '../tasks/taskMachine'
import { activate, complexity, propose } from './policies'
import { rate } from '../economy/ledger'

export function scheduleRenewal(s: GameState, c: Client, p: Policy) {
  if (p.renewalTaskId || p.expiryDay - s.gameDay > b.opportunities.renewalLeadDays) return
  const t = enqueue(s, 'CE', 'renewal', c.id, 1, s.gameDay, p.expiryDay, complexity(c), p.id)
  p.renewalTaskId = t.caseId = t.id
}

export function renewalChance(s: GameState, c: Client, t: Task) {
  const { ability, bonus } = contributors(s, t, 'renewalChance')
  const r = b.success.renewal
  return clamp(r.base + r.trust * c.trust + r.skill * ability + r.quality * taskQuality(t) + bonus +
    synergy(s, c.id) * b.team.chance + (c.renewalStrategy ? b.renewalPlans[c.renewalStrategy].chance : 0) +
    t.successModifier - (s.gameDay > t.dueDay ? b.opportunities.lateRenewalPenalty : 0), ...r.range)
}

export function settleRenewals(s: GameState, next: () => number) {
  for (const p of s.policies) {
    if (p.status !== 'active' || p.expiryDay > s.gameDay) continue
    const t = s.tasks.find(t => t.id === p.renewalTaskId)
    if (t && t.status !== 'cancelled') {
      if (t.status !== 'completed') continue
      const ops = s.tasks.filter(x => x.caseId === t.id && x.department === 'Operation')
      if (!ops.some(x => x.type === 'policyCheck') || ops.some(x => x.status !== 'completed')) continue
    }
    const c = s.clients.find(x => x.id === p.clientId)!
    const won = t?.status === 'completed' && next() < renewalChance(s, c, t)
    p.status = 'expired'
    p.decidedDay = s.gameDay
    c.activePolicyIds = []
    c.status = 'lost'
    if (!t || t.status !== 'completed') continue
    const plan = c.renewalStrategy && b.renewalPlans[c.renewalStrategy]
    if (plan) {
      c.trust = clamp(c.trust + plan.trust)
      const followUp = enqueue(s, 'CE', 'maintenance', c.id, 2, s.gameDay, s.gameDay + 15, 1, p.id)
      followUp.requiredWU = plan.work
      followUp.caseId = t.id
    }
    if (!won) continue
    const renewed = propose(s, c, p.term + 1)
    renewed.commissionBps = rate(renewed.commissionBps, t.revenueBps ?? 10000)
    if (plan) renewed.commissionBps = rate(renewed.commissionBps, plan.margin)
    renewed.clientConfirmed = renewed.insurerConfirmed = renewed.operationConfirmed = true
    activate(s, c, renewed, taskQuality(t))
  }
}
