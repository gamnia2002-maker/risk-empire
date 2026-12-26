import { expect, test } from 'vitest'
import { createInitialState } from '../../src/engine/simulation'
import { collectDue, recognizeRevenue, settle } from '../../src/engine/economy/receivables'
import { payMonthly } from '../../src/engine/economy/payroll'
import { post } from '../../src/engine/economy/ledger'
import { assertInvariants, probability } from '../../src/engine/invariants'
import type { LedgerEntry } from '../../src/engine/types'

function commission() {
  const s = createInitialState(0)
  const p = s.policies[0]!
  const source = { kind: 'new', policyId: p.id, term: 1 } as const
  expect(() => recognizeRevenue(s, source)).toThrow()
  p.commissionStatus = 'pending'
  expect(recognizeRevenue(s, source)).toBe(true)
  expect(recognizeRevenue(s, source)).toBe(false)
  return s
}

test('one commission across all lines and one collection at maturity', () => {
  const s = commission()
  collectDue(s,29)
  expect(s.company.cash).toBe(3000000)
  expect(s.receivables[0]?.amount).toBe(300000)
  s.gameDay = 30
  collectDue(s,30)
  collectDue(s,30)
  expect(s.ledger).toHaveLength(2)
  expect(s.company.cash).toBe(3300000)
  assertInvariants(s)
  s.company.cash++
  expect(() => assertInvariants(s)).toThrow()
})

test('partial retries and write-off reconcile independently', () => {
  const s = commission()
  const r = s.receivables[0]!
  for (let i = 0; i < 2; i++) settle(s,r.id,'collection',0,{ id: 'part1', amount: 200000 })
  expect(r.amount).toBe(100000)
  assertInvariants(s)
  settle(s,r.id,'writeOff',0)
  collectDue(s,90)
  expect(s.company.cash).toBe(3200000)
  assertInvariants(s)
  s.receivables[0]!.amount++
  expect(() => assertInvariants(s)).toThrow()
})

test('monthly expenses are idempotent and reject duplicate keys during replay', () => {
  const s = createInitialState(1)
  s.gameDay = 30
  payMonthly(s,30)
  payMonthly(s,30)
  expect(s.company.cash).toBe(3000000 - 410500)
  assertInvariants(s)
  s.ledger = [...s.ledger, s.ledger[0]!]
  expect(() => assertInvariants(s)).toThrow()
})

test('insurer losses, fictitious charges and invalid numeric data are rejected', () => {
  const s = createInitialState(1)
  expect(() => post(s, { kind: 'claim', amount: 1, transactionKey: 'claim', day: 0 } as unknown as LedgerEntry)).toThrow()
  expect(() => probability(1.01)).toThrow()
  s.company.cash = Infinity
  expect(() => assertInvariants(s)).toThrow()
})

test('a reversal reopens the balance without modifying or reusing the original collection', () => {
  const s = commission()
  s.gameDay = 30
  collectDue(s,30)
  const original = s.ledger[1]!
  const reversal = { kind:'reversal', reversesKey:original.transactionKey,
    transactionKey:'reversal:' + original.transactionKey, amount:original.amount, day:30 } as const
  expect(post(s,reversal)).toBe(true)
  expect(post(s,reversal)).toBe(false)
  expect(s.receivables[0]?.status).toBe('open')
  expect(s.company.cash).toBe(3000000)
  assertInvariants(s)
  collectDue(s,30)
  expect(s.ledger[1]).toBe(original)
  expect(s.company.cash).toBe(3300000)
  assertInvariants(s)
})
