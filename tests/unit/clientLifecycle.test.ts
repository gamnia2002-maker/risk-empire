import { expect, test } from 'vitest'
import { createInitialState, simulationSession, stepDay, applyCommand } from '../../src/engine/simulation'
import { addOpportunity, generateOpportunities } from '../../src/engine/clients/acquisition'
import { activate, complexity, propose } from '../../src/engine/clients/policies'
import { renewalChance, scheduleRenewal, settleRenewals } from '../../src/engine/clients/renewal'
import { completeOperation } from '../../src/engine/departments/operation'
import { completeClaim } from '../../src/engine/departments/claim'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { assertInvariants } from '../../src/engine/invariants'
import type { Task } from '../../src/engine/types'

function finish(t: Task) {
  t.completedWU = t.requiredWU
  t.contributions = [{ employeeId:'S001', wu:t.completedWU, quality:85 }]
  Object.assign(t, { status:'completed', closedDay: t.dueDay })
}

test('opening prospects, size gate, complexity and a single commission per annual package', () => {
  const s = createInitialState(4)
  expect(s.opportunities).toHaveLength(4)
  expect(new Set(s.clients.slice(12).map(c => c.industry)).size).toBe(4)
  generateOpportunities(Object.assign(s,{ gameDay:1 }), () => 0.99)
  expect(s.opportunities).toHaveLength(8)
  expect(s.clients.every(c => c.size !== 'large')).toBe(true)
  s.gameDay = 181
  s.company.reputation = 55
  s.company.marketMultiplier = 1.2
  addOpportunity(s,'semiconductor',() => 0.99)
  const c = s.clients.at(-1)!
  expect(complexity(c)).toBeCloseTo(1.95)
  const p = propose(s,c)
  expect(p.premium).toBe(9_000_000)
  expect(() => activate(s,c,p,80)).toThrow()
  p.clientConfirmed = p.insurerConfirmed = p.operationConfirmed = true
  activate(s,c,p,80)
  expect(s.receivables.map(r => r.amount)).toEqual([900000])
  expect(() => activate(s,c,p,80)).toThrow()
  assertInvariants(s)
})

test('corrections block renewal and a late discounted term does not alter the prior term', () => {
  const s = createInitialState(3)
  const c = s.clients[0]!, p = s.policies[0]!
  scheduleRenewal(s,c,p)
  const t = s.tasks[0]!
  t.revenueBps = 9000
  finish(t)
  s.gameDay = 20
  const op = enqueue(s,'Operation','policyCheck',c.id,1,20,20,1,p.id)
  op.caseId = t.id
  finish(op)
  completeOperation(s,op,() => 0)
  settleRenewals(s,() => 0)
  expect(s.receivables).toHaveLength(0)
  const onTime = renewalChance(s,c,t)
  s.gameDay++
  expect(onTime - renewalChance(s,c,t)).toBeCloseTo(0.2)
  finish(s.tasks.at(-1)!)
  settleRenewals(s,() => 0)
  expect([p.status,p.commissionBps,s.policies.at(-1)?.commissionBps]).toEqual(['expired',1000,900])
  expect(s.receivables[0]?.amount).toBe(270000)
  assertInvariants(s)
})

test('claim advocacy changes trust without booking the insured loss', () => {
  const s = createInitialState(1)
  const t = enqueue(s,'Claim','majorClaim','C001',0,0,60)
  finish(t)
  s.gameDay = 70
  completeClaim(s,t)
  expect(s.clients[0]?.trust).toBe(76)
  expect(s.ledger).toHaveLength(0)
})

test('headless and immutable paths agree through commands, month close and expiry', () => {
  const run = simulationSession(11)
  let s = createInitialState(11)
  for (let i = 0; i < 48; i++) {
    run.tick()
    s = stepDay(s)
    while (s.events.pending.length) {
      const id = s.events.pending[0]!.eventInstanceId
      const cmd = { type:'resolveEvent', eventInstanceId:id, commandId:id, optionId:'A' } as const
      run.send(cmd)
      s = applyCommand(s,cmd)
    }
  }
  expect(run.state).toEqual(s)
  expect(s.opportunities.slice(0,4).every(o => o.status !== 'open')).toBe(true)
})
