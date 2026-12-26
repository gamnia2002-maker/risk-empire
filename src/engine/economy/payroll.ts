import { balance } from '../../data/balance'
import { gameMonth } from '../clock'
import type { GameState } from '../types'
import { post, rate } from './ledger'

export function monthlyExpenses(s: GameState, expanded = s.office.expanded) {
  const salaries = s.employees.reduce((a, e) => a + e.salary, 0)
  return salaries + rate(salaries, balance.finance.personnelCostBps) + balance.finance.overhead +
    (expanded ? balance.office.expandedRent : balance.finance.rent) +
    s.equipment.reduce((a, e) => a + balance.equipment[e.type].maintenance, 0)
}

export function payMonthly(s: GameState, day: number) {
  function charge(kind: 'payroll' | 'rent' | 'personnelCost' | 'overhead' | 'maintenance',
    amount: number, sourceId = s.office.id) {
    if (amount) post(s, { kind, amount, sourceId, day, transactionKey: [kind, sourceId, gameMonth(day)].join(':') })
  }
  for (const e of s.employees) charge('payroll', e.salary, e.id)
  charge('personnelCost', rate(s.employees.reduce((a, e) => a + e.salary, 0), balance.finance.personnelCostBps))
  charge('rent', s.office.expanded ? balance.office.expandedRent : balance.finance.rent)
  charge('overhead', balance.finance.overhead)
  for (const e of s.equipment) charge('maintenance', balance.equipment[e.type].maintenance, e.id)
}

export function cashWarning(s: GameState) {
  return s.company.cash < balance.finance.cashWarningMonths * monthlyExpenses(s)
}
