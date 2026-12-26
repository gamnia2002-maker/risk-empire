import { balance as b } from '../../data/balance'
import type { GameState, Policy, Task } from '../types'
import { enqueue } from '../tasks/taskMachine'
import { contributors } from '../employees/traits'
import { clamp } from '../employees/attributes'
import { rate } from '../economy/ledger'
import { synergy } from '../brokerage'
import { lose } from '../clients/acquisition'

export function requestPlacement(s: GameState, p: Policy, t: Task) {
  const id = 'placement-' + s.nextSequence++
  p.placementId = id
  s.placements.push({ id, policyId: p.id, term: p.term, kind: 'facultative', mandateId: 'mandate-' + id,
    incomeEligible: true, cededPremium: rate(p.premium, b.finance.cededPremiumBps), brokerageBps: b.finance.brokerageBps,
    status: 'requested', operationConfirmed: false })
  const review = enqueue(s, 'RI', 'riskReview', p.clientId, 2, s.gameDay, t.dueDay, t.complexity, p.id)
  review.caseId = review.placementId = id
}

export function completeRI(s: GameState, t: Task, next: () => number) {
  const placement = s.placements.find(x => x.id === t.placementId)!
  const o = s.opportunities.find(x => x.clientId === t.clientId && x.status === 'open')!
  placement.status = 'negotiating'
  if (t.type === 'negotiation') {
    const r = b.success.capacity
    const { ability, bonus } = contributors(s, t, 'capacityChance')
    const client = s.clients.find(c => c.id === t.clientId)!
    const plan = client.riNegotiation && b.negotiation[client.riNegotiation]
    const team = synergy(s, client.id, 'placement')
    const pressure = Math.max(0, s.company.marketMultiplier - 1) + Math.max(0, 40 - s.company.marketRelationship) / 200
    const chance = clamp(r.base + r.skill * ability + r.market * s.company.marketRelationship +
      bonus + t.successModifier - o.difficulty - pressure + (plan?.chance ?? 0) + team * b.team.chance, ...r.range)
    const won = next() < chance
    if (plan) s.company.reputation = clamp(s.company.reputation + (won ? plan.win : plan.loss))
    if (!won) return lose(s, o, 'lost')
    const policy = s.policies.find(p => p.id === placement.policyId)!
    const adjustment = (plan?.priceBps ?? 0) + Math.round(pressure * 2000)
    placement.cededPremium = rate(policy.premium, b.finance.cededPremiumBps + adjustment)
    placement.brokerageBps += (plan?.brokerageBps ?? 0) + Math.round(team * b.team.brokerageBps)
    placement.status = 'confirmed'
    const op = enqueue(s, 'Operation', 'placementCheck', t.clientId, 1, s.gameDay, t.dueDay, t.complexity, t.policyId)
    op.caseId = op.placementId = placement.id
  } else {
    const stage = enqueue(s, 'RI', t.type === 'riskReview' ? 'marketContact' : 'negotiation',
      t.clientId, 2, s.gameDay, t.dueDay, t.complexity, t.policyId)
    stage.caseId = stage.placementId = placement.id
    stage.successModifier = t.successModifier
  }
}
