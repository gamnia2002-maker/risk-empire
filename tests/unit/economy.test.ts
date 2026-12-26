import { expect, test } from 'vitest'
import { applyCommand, createInitialState, stepDay } from '../../src/engine/simulation'
import { assertInvariants } from '../../src/engine/invariants'
import { recognizeRevenue, collectDue } from '../../src/engine/economy/receivables'
import { profitSince } from '../../src/engine/economy/ledger'
import { enqueue } from '../../src/engine/tasks/taskMachine'

test('independent RI mandate and eligibility gate brokerage, then cash follows 45 days later', () => {
  const s = createInitialState(3)
  const p = s.policies[0]!
  p.placementId = 'RI1'
  s.placements.push({ id: 'RI1', policyId: p.id, term: p.term, kind: 'facultative', mandateId: 'M1',
    incomeEligible: false, cededPremium: 900000, brokerageBps: 500, status: 'confirmed', operationConfirmed: true })
  const source = { kind: 'brokerage', placementId: 'RI1' } as const
  expect(() => recognizeRevenue(s,source)).toThrow()
  s.placements[0]!.incomeEligible = true
  expect(recognizeRevenue(s,source)).toBe(true)
  expect(recognizeRevenue(s,source)).toBe(false)
  expect(s.receivables[0]?.dueDay).toBe(45)
  s.gameDay = 45
  collectDue(s,45)
  expect(profitSince(s,-1)).toBe(45000)
  expect(s.company.cash).toBe(3045000)
  assertInvariants(s)
})

test('only completed consulting work earns a fee and claims never create expenses', () => {
  let s = createInitialState(2)
  const task = enqueue(s,'CE','consulting','C001',0,0,15)
  task.agreedFee = 8000
  enqueue(s,'Claim','ordinaryClaim','C001',2,0,15)
  const source = { kind:'fee', serviceId:task.id } as const
  expect(() => recognizeRevenue(s,source)).toThrow()
  for (let i = 0; i < 10; i++) {
    s = stepDay(s)
    const request = s.events.pending.find(e => e.templateId === 'E18')
    if (request) s = applyCommand(s, { type:'resolveEvent', commandId:request.eventInstanceId,
      eventInstanceId:request.eventInstanceId, optionId:'A' })
  }
  expect(s.tasks[1]?.status).toBe('completed')
  expect(recognizeRevenue(s,source)).toBe(false)
  expect(s.ledger.map(e => e.transactionKey)).toEqual(['revenue:' + task.id + ':FEE'])
  expect(s.receivables[0]?.dueDay).toBe(s.ledger[0]!.day + 15)
})

test('command replay cannot double-charge a workstation or mutate the previous snapshot', () => {
  const s = createInitialState(42)
  const cmd = { type:'buyEquipment', commandId:'desk', floorId:1,
    installation:{ type:'ergonomic', employeeId:'S001', slotId:'desk-1' } } as const
  const bought = applyCommand(s,cmd)
  expect(applyCommand(bought,cmd)).toBe(bought)
  expect(bought.company.cash).toBe(2975000)
  expect(s.company.cash).toBe(3000000)
  expect(() => applyCommand(bought,{ ...cmd,commandId:'another' })).toThrow()
})
