import { balance as b } from '../../data/balance'
import { synergy } from '../brokerage'
import { clientDefaults, reservedNames } from './nameGenerator'
import type { GameState, Industry, Opportunity, Task } from '../types'
import { clamp } from '../employees/attributes'
import { contributors } from '../employees/traits'
import { enqueue, transition } from '../tasks/taskMachine'
import { complexity } from './policies'

export function addOpportunity(s: GameState, industry: Industry, next: () => number, used = reservedNames(s.clients)) {
  const { small, medium, large } = b.sizes
  const big = s.gameDay > b.opportunities.earlyMonths * b.time.daysPerMonth &&
    s.company.reputation >= b.market.largeMinReputation
  const roll = next() * (small.weight + medium.weight + (big ? large.weight : 0))
  const size = roll < small.weight ? 'small' : roll < small.weight + medium.weight ? 'medium' : 'large'
  const id = 'prospect-' + s.nextSequence++
  s.clients.push({ taskForce: [], renewalStrategy: null, riNegotiation: null, id, ...clientDefaults(s, id, industry, s.initialSeed, used), industry, size, trust: 50,
    activePolicyIds: [], status: 'prospect' })
  const rules = b.opportunities
  const remainingDays = s.gameDay === 0 ? rules.initialRemainingDays : rules.lifetimeDays
  const o: Opportunity = { id: 'opp-' + id, clientId: id, createdDay: s.gameDay,
    expiresDay: s.gameDay + remainingDays, status: 'open',
    difficulty: next() * b.market.difficulty[1], quality: 0, successModifier: 0 }
  s.opportunities.push(o)
  return o
}

export function lose(s: GameState, o: Opportunity, reason: 'expired' | 'lost') {
  o.status = reason
  o.decidedDay = s.gameDay
  s.clients.find(c => c.id === o.clientId)!.status = 'lost'
  const p = s.policies.find(x => x.clientId === o.clientId && x.status === 'proposal')
  if (p) {
    p.status = 'declined'
    const ri = s.placements.find(x => x.id === p.placementId)
    if (ri && !ri.operationConfirmed) ri.status = 'failed'
  }
  for (const t of s.tasks) if (t.clientId === o.clientId && t.type !== 'consulting' && !('closedDay' in t))
    transition(t, { status: 'cancelled', closedDay: s.gameDay })
}

export function generateOpportunities(s: GameState, next: () => number) {
  const day = s.gameDay
  if ((day - 1) % b.time.daysPerMonth === 0) {
    const rules = b.opportunities
    const count = day === 1 ? rules.firstMonthCount : clamp(Math.round(rules.base + s.company.reputation * rules.perReputation +
      s.employees.filter(e => e.employmentStatus === 'active' && e.department === 'CE').length * rules.perCE), rules.min, rules.max)
    const used = reservedNames(s.clients)
    const pool = b.initial.opportunityIndustries
    for (let i = 0; i < count; i++) addOpportunity(s, pool[Math.floor(next() * pool.length)]!, next, used)
  }
  for (const o of s.opportunities) {
    if (o.status !== 'open') continue
    if (o.expiresDay <= day) lose(s, o, 'expired')
    else if (o.createdDay === day || day === 1 && o.createdDay === 0) {
      const c = s.clients.find(c => c.id === o.clientId)!
      // Give in-flight proposals precedence over qualifying another lead.
      const priority = s.departmentPriorities.CE === 1 ? 4 : 3
      enqueue(s, 'CE', 'acquisition', c.id, priority, day, o.expiresDay, complexity(c)).caseId = o.id
    }
  }
}

export function newChance(s: GameState, o: Opportunity, task: Task) {
  const r = b.success.new
  const { ability, bonus } = contributors(s, task, 'newChance')
  return clamp(r.base + r.skill * ability + r.reputation * s.company.reputation + r.quality * o.quality +
    bonus + synergy(s, o.clientId) * b.team.chance + o.successModifier - o.difficulty -
    (s.company.difficulty === 'challenge' ? b.challenge.closePenalty : 0), ...r.range)
}
