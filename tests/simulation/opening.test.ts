import { expect, test } from 'vitest'
import { balance } from '../../src/data/balance'

test('opening portfolio has renewal potential but no outstanding income', () => {
  const { initial, industries } = balance
  expect(initial.fixedMonthlyExpenses).toBe(410_500)
  expect(initial.receivables).toBe(0)
  expect(initial.clients).toHaveLength(12)
  expect(initial.clients.map(c => c.renewalInDays)).toEqual([20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320, 350])
  const potential = initial.clients.reduce((sum, client) => {
    expect(client.commissionStatus).toBe('recognizedBeforeStart')
    const { premium, commissionBps } = industries[client.industry]
    return sum + premium * commissionBps / 10_000
  }, 0)
  expect(potential).toBe(3_249_000)
})

test('department and management weights are normalized', () => {
  for (const weights of Object.values(balance.weights)) {
    expect(Object.values(weights).reduce<number>((sum, w) => sum + w, 0)).toBeCloseTo(1)
  }
})
