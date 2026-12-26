import { balance as b } from '../../data/balance'
import type { GameState, Task } from '../types'
import { enqueue, taskQuality } from '../tasks/taskMachine'
import { lose, newChance } from '../clients/acquisition'
import { propose } from '../clients/policies'
import { recognizeRevenue } from '../economy/receivables'
import { requestPlacement } from './ri'

export function completeCE(s: GameState, t: Task, next: () => number) {
  if (t.type === 'consulting' && t.agreedFee) recognizeRevenue(s, { kind: 'fee', serviceId: t.id })
  if (t.type === 'renewal' || t.type === 'confirmation') {
    if (t.type === 'confirmation') {
      const p = s.policies.find(x => x.id === t.policyId)!
      p.clientConfirmed = p.insurerConfirmed = true
    }
    enqueue(s, 'Operation', 'policyCheck', t.clientId, 1, s.gameDay, Math.max(s.gameDay, t.dueDay),
      t.complexity, t.policyId).caseId = t.caseId
    return
  }
  const o = s.opportunities.find(x => x.id === t.caseId && x.status === 'open')
  if (!o) return
  const c = s.clients.find(x => x.id === t.clientId)!
  if (t.type === 'acquisition' || t.type === 'interview') {
    const stage = enqueue(s, 'CE', t.type === 'acquisition' ? 'interview' : 'proposal',
      c.id, 2, s.gameDay, o.expiresDay, t.complexity)
    stage.caseId = o.id
    stage.qualityModifier = t.qualityModifier
  } else if (t.type === 'proposal') {
    o.quality = taskQuality(t)
    if (next() >= newChance(s, o, t)) return lose(s, o, 'lost')
    const p = propose(s, c)
    if (next() < b.industries[c.industry].riChance) requestPlacement(s, p, t)
    else enqueue(s, 'CE', 'confirmation', c.id, 2, s.gameDay, o.expiresDay, t.complexity, p.id).caseId = o.id
  }
}
