import { balance } from '../../data/balance'
import { bonusPolicies } from '../../data/career'
import { monthlyExpenses, monthlyRent } from './expenses'
import { clamp } from '../employees/attributes'
import { gameMonth, gameYear } from '../clock'
import type { GameState } from '../types'
import { modifier } from '../employees/traits'
import { repayArrears, syncCrisis } from './survival'
import { post, rate } from './ledger'

export { monthlyExpenses, monthlyRent }

export function payMonthly(s: GameState, day: number) {
  if (s.ledger.some(e => e.kind === 'rent' && gameMonth(e.day) === gameMonth(day))) return
  repayArrears(s)
  const active = s.employees.filter(e => e.employmentStatus === 'active')
  const salaries = active.reduce((total, e) => total + e.salary, 0)
  function charge(kind: 'payroll' | 'rent' | 'personnelCost' | 'overhead' | 'maintenance',
    amount: number, sourceId = s.office.id) {
    if (amount) post(s, { kind, amount, sourceId, day,
      ...(kind === 'personnelCost' && paid < salaries ? { grossPayroll: salaries } : {}),
      transactionKey: [kind, sourceId, gameMonth(day)].join(':') })
  }
  // Allocate from the remaining gross so the final employee absorbs only rounding residue.
  const paid = clamp(s.company.cash, 0, salaries)
  let remaining = paid, gross = salaries
  for (const e of active) {
    const amount = Math.round(remaining * (e.salary / gross))
    remaining -= amount
    gross -= e.salary
    charge('payroll', amount, e.id)
    if (amount < e.salary) {
      e.owedArrears += e.salary - amount
      e.arrearsSinceDay ??= day
      e.arrearsDays = day - e.arrearsSinceDay + 1
      e.enduredArrears = s.company.everHadArrears = true
    }
  }
  charge('personnelCost', rate(salaries, balance.finance.personnelCostBps))
  charge('rent', monthlyRent(s))
  charge('overhead', balance.finance.overhead)
  for (const e of s.equipment) charge('maintenance', balance.equipment[e.type].maintenance, e.id)
  syncCrisis(s)
  if (['normal', 'warning'].includes(s.company.crisisStage) && day > 0 && day % balance.time.daysPerYear === 0 && active.length) {
    const policy = bonusPolicies[s.annualBonusPolicy]
    const amount = Math.max(1, rate(salaries, policy.bps))
    if (post(s, { kind: 'annualBonus', amount, day, sourceId: s.annualBonusPolicy,
      transactionKey: 'annual_bonus_y' + gameYear(day) })) {
      s.lastBonusPolicy = s.annualBonusPolicy
      for (const e of active) e.morale = clamp(e.morale + policy.morale * (policy.morale > 0 ? modifier(e, 'bonusMood', 1) : 1))
    }
  }
  syncCrisis(s)
}

export function cashWarning(s: GameState) {
  return s.company.cash < balance.finance.cashWarningMonths * monthlyExpenses(s)
}
