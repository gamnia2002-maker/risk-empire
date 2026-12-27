import { activity } from '../events/activity'
import { balance as b } from '../../data/balance'
import type { Client, GameState, Policy, Task } from '../types'
import { enqueue, taskQuality } from '../tasks/taskMachine'
import { clamp } from '../employees/attributes'
import { createRng } from '../rng'
import { complexity } from '../clients/policies'

// A client-day has one independent incident draw. Hiring, decisions and policy ordering
// cannot reroll an existing client's accident. The major interval is a subset of all accidents.
export function accident(s: GameState, c: Client, p: Policy) {
  const info = b.industries[c.industry]
  let key = s.initialSeed ^ 0x811c9dc5
  for (const ch of c.id) key = Math.imul(key ^ ch.charCodeAt(0), 16777619)
  const roll = createRng((key + Math.imul(s.gameDay, 0x9e3779b9)) >>> 0).next()
  const daily = 1 - (1 - info.annualAccident) ** (1 / b.time.daysPerYear)
  if (roll >= daily) return
  activity(s, 'claim', c.id)
  const major = roll < daily * info.majorShare
  const task = enqueue(s, 'Claim', major ? 'majorClaim' : 'ordinaryClaim', c.id, major ? 0 : 2, s.gameDay,
    s.gameDay + (major ? b.claims.majorDays : b.claims.ordinaryDays), complexity(c), p.id)
  task.caseId = task.id
}

export function completeClaim(s: GameState, task: Task) {
  const c = s.clients.find(x => x.id === task.clientId)!
  const rules = b.claims
  const delta = rules.trustByMinQuality.find(([min]) => taskQuality(task) >= min)![1]
  const late = Math.floor(Math.max(0, s.gameDay - task.dueDay) / rules.penaltyIntervalDays)
  c.trust = clamp(c.trust + delta - Math.min(rules.maxPenalty, late * rules.latePenalty))
}
