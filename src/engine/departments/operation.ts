import { balance as b } from '../../data/balance'
import type { GameState, Task } from '../types'
import { enqueue, taskQuality } from '../tasks/taskMachine'
import { clamp } from '../employees/attributes'
import { activate } from '../clients/policies'

export function completeOperation(s: GameState, t: Task, next: () => number) {
  if (t.type !== 'policyCheck' && t.type !== 'placementCheck' && t.type !== 'correction') return
  const error = b.success.error
  if (t.type !== 'correction' && next() < clamp(error.base + error.quality * taskQuality(t), ...error.range)) {
    const fix = enqueue(s, 'Operation', 'correction', t.clientId, 1, s.gameDay, Math.max(s.gameDay, t.dueDay),
      t.complexity, t.policyId)
    fix.caseId = t.caseId
    fix.placementId = t.placementId
    return
  }
  const p = s.policies.find(x => x.id === t.policyId)!
  if (p.status !== 'proposal') return // Renewal checks are consumed at expiry.
  const o = s.opportunities.find(x => x.clientId === t.clientId && x.status === 'open')!
  if (t.placementId) {
    s.placements.find(x => x.id === t.placementId)!.operationConfirmed = true
    const confirm = enqueue(s, 'CE', 'confirmation', t.clientId, 2, s.gameDay, o.expiresDay, t.complexity, p.id)
    confirm.caseId = o.id
    confirm.placementId = t.placementId
  } else {
    p.operationConfirmed = true
    activate(s, s.clients.find(x => x.id === t.clientId)!, p, o.quality)
    o.status = 'won'
    o.decidedDay = s.gameDay
  }
}
