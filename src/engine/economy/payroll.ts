import { balance } from '../../data/balance'
import { bonusPolicies } from '../../data/career'
import { floors } from '../../data/office'
import { clamp } from '../employees/attributes'
import { gameMonth, gameYear } from '../clock'
import type { GameState } from '../types'
import { post, rate } from './ledger'

export function monthlyRent(s: GameState, expanded = s.office.expanded) {
  return s.office.unlockedFloors.reduce<number>((sum, n) => sum + floors[n].rent, balance.finance.rent) +
    (expanded && !s.office.expanded ? floors[2].rent : 0)
}

export function monthlyExpenses(s: GameState, expanded = s.office.expanded) {
  const salaries = s.employees.reduce((a, e) => a + e.salary, 0)
  return salaries + rate(salaries, balance.finance.personnelCostBps) + balance.finance.overhead +
    monthlyRent(s, expanded) +
    s.equipment.reduce((a, e) => a + balance.equipment[e.type].maintenance, 0)
}

export function payMonthly(s: GameState, day: number) {
  function charge(kind: 'payroll' | 'rent' | 'personnelCost' | 'overhead' | 'maintenance',
    amount: number, sourceId = s.office.id) {
    if (amount) post(s, { kind, amount, sourceId, day, transactionKey: [kind, sourceId, gameMonth(day)].join(':') })
  }
  for (const e of s.employees) charge('payroll', e.salary, e.id)
  charge('personnelCost', rate(s.employees.reduce((a, e) => a + e.salary, 0), balance.finance.personnelCostBps))
  charge('rent', monthlyRent(s))
  charge('overhead', balance.finance.overhead)
  for (const e of s.equipment) charge('maintenance', balance.equipment[e.type].maintenance, e.id)
  if (day > 0 && day % balance.time.daysPerYear === 0 && s.employees.length) {
    const policy = bonusPolicies[s.annualBonusPolicy]
    const amount = Math.max(1, rate(s.employees.reduce((a, e) => a + e.salary, 0), policy.bps))
    if (post(s, { kind: 'annualBonus', amount, day, sourceId: s.annualBonusPolicy,
      transactionKey: 'annual_bonus_y' + gameYear(day) })) {
      s.lastBonusPolicy = s.annualBonusPolicy
      for (const e of s.employees) e.morale = clamp(e.morale + policy.morale)
    }
  }
}

export function cashWarning(s: GameState) {
  return s.company.cash < balance.finance.cashWarningMonths * monthlyExpenses(s)
}
