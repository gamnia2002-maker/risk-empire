import { activity } from '../events/activity'
import { balance as b } from '../../data/balance'
import type { Client, GameState, Policy } from '../types'
import { clamp } from '../employees/attributes'
import { recognizeRevenue } from '../economy/receivables'
import { check } from '../economy/ledger'

export const complexity = (c: Client) =>
  clamp(b.industries[c.industry].complexity * b.sizes[c.size].complexity, ...b.complexity)

export function propose(s: GameState, c: Client, term = 1) {
  const industry = b.industries[c.industry]
  const premium = Math.round(industry.premium * b.sizes[c.size].premium *
    clamp(s.company.marketMultiplier, b.market.min, b.market.max))
  const p: Policy = { id: 'policy-' + s.nextSequence++, clientId: c.id, term, lines: [...industry.lines],
    premium, commissionBps: industry.commissionBps, status: 'proposal', startDay: s.gameDay,
    expiryDay: s.gameDay + b.time.daysPerYear, clientConfirmed: false, insurerConfirmed: false,
    operationConfirmed: false, placementId: null, commissionStatus: 'pending', renewalTaskId: null }
  s.policies.push(p)
  return p
}

export function activate(s: GameState, c: Client, p: Policy, quality: number) {
  check(p.clientId === c.id && !c.activePolicyIds.length && p.status === 'proposal' &&
    p.clientConfirmed && p.insurerConfirmed && p.operationConfirmed, 'Incomplete policy')
  const placement = s.placements.find(x => x.id === p.placementId)
  check(!p.placementId || placement?.status === 'confirmed' && placement.operationConfirmed, 'Missing capacity')
  activity(s, 'deal', c.id)
  p.status = 'active'
  p.startDay = s.gameDay
  p.expiryDay = s.gameDay + b.time.daysPerYear
  if (p.term === 1 && c.taskForce.length >= 2) s.taskForceWins++
  c.status = 'active'
  c.activePolicyIds = [p.id]
  const rules = b.service
  c.trust = clamp(c.trust + (quality >= rules.good ? rules.trustGain : quality < rules.poor ? -rules.trustLoss : 1))
  if (quality >= rules.good) s.company.reputation = clamp(s.company.reputation + rules.reputationGain)
  recognizeRevenue(s, { kind: p.term === 1 ? 'new' : 'renewal', policyId: p.id, term: p.term })
  if (placement?.incomeEligible) recognizeRevenue(s, { kind: 'brokerage', placementId: placement.id })
}
