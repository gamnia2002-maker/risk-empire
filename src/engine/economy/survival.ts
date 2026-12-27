import { recordMilestone } from '../employees/milestones'
import { balance } from '../../data/balance'
import { clamp } from '../employees/attributes'
import { modifier } from '../employees/traits'
import { reassignOrFire } from '../employees/recruitment'
import { createRng, derivedSeed } from '../rng'
import type { Employee, GameState } from '../types'
import { check, post } from './ledger'
import { monthlyExpenses } from './expenses'

export type CutRate = 0.05 | 0.1 | 0.15 | 0.2
export const patienceDays = (e: Employee) =>
  clamp(7 + Math.round(0.35 * e.attributes.loyalty) + modifier(e, 'patience'), 3, 49)

export const totalArrears = (s: GameState) =>
  [...s.employees, ...s.resignedEmployees].reduce((sum, e) => sum + e.owedArrears, 0)

export function crisisStage(s: GameState): GameState['company']['crisisStage'] {
  if (totalArrears(s)) return s.employees.some(e => e.owedArrears && e.arrearsDays > patienceDays(e)) ? 'exodus' : 'arrears'
  return s.company.cash >= 0 ? 'normal' : s.company.negativeCashDays >= 7 ? 'bonus_freeze' : 'warning'
}

export function syncCrisis(s: GameState) {
  const c = s.company
  c.crisisSinceDay = c.cash < 0 ? c.crisisSinceDay ?? s.gameDay : null
  c.negativeCashDays = c.crisisSinceDay === null ? 0 : s.gameDay - c.crisisSinceDay + 1
  c.crisisStage = crisisStage(s)
  c.status = !s.employees.length ? 'bankrupt' : c.crisisStage === 'normal' ? 'operating' : 'crisis'
}

export function repayEmployee(s: GameState, e: Employee) {
  const amount = Math.min(s.company.cash, e.owedArrears)
  if (amount <= 0) return
  check(post(s, { kind: 'arrearsRepayment', day: s.gameDay, amount, sourceId: e.id,
    transactionKey: `arrears:${e.id}:${s.ledger.length}` }), 'Duplicate repayment')
  e.owedArrears -= amount
  if (!e.owedArrears) {
    e.arrearsSinceDay = null
    e.arrearsDays = 0
  }
}

export function repayArrears(s: GameState) {
  if (s.company.cash > 0) for (const e of [...s.employees, ...s.resignedEmployees]) {
    if (e.owedArrears) repayEmployee(s, e)
    if (!s.company.cash) break
  }
  if (!totalArrears(s)) for (const e of s.employees) if (e.enduredArrears) {
    e.attributes.loyalty = clamp(e.attributes.loyalty + 4)
    e.morale = clamp(e.morale + 10)
    recordMilestone(e, s.gameDay, 'survived_crisis')
    e.enduredArrears = false
  }
  syncCrisis(s)
}

// Run once before assignments so an employee who leaves never contributes that day.
export function advanceCrisis(s: GameState) {
  for (const e of s.employees) if (e.arrearsSinceDay !== null)
    e.arrearsDays = s.gameDay - e.arrearsSinceDay + 1
  syncCrisis(s)
  const loss = s.company.crisisStage === 'bonus_freeze' ? 0.5 : totalArrears(s) ? 1 : 0
  for (const e of s.employees) {
    const d = e.arrearsDays - patienceDays(e)
    if (d > 0) {
      const chance = Math.min(0.65, 0.05 + 0.02 * d + 0.002 * (100 - e.morale))
      if (createRng(derivedSeed(`arrears:${s.initialSeed}:${s.gameDay}:${e.id}`)).next() < chance) {
        reassignOrFire(s, e.id, undefined, true)
        continue
      }
    }
    e.morale = clamp(e.morale - loss * modifier(e, 'crisisLoss', 1))
  }
  syncCrisis(s)
}

export function computeCashRunwayDays(s: GameState) {
  return Math.floor(Math.max(0, s.company.cash - totalArrears(s)) * balance.time.daysPerMonth / monthlyExpenses(s))
}

export function previewSalaryCut(s: GameState, rate: CutRate) {
  check([0.05, 0.1, 0.15, 0.2].includes(rate), 'Invalid cut rate')
  const last = s.company.lastSalaryCutDay
  const cooldownDays = last === null ? 0 : Math.max(0, last + 30 - s.gameDay)
  const employees = s.employees.map(e => {
    const salary = Math.max(Math.ceil(e.baseSalary * 7 / 10), Math.round(e.salary * (1 - rate)))
    const impact = salary < e.salary ? rate * 10 : 0
    const loss = 8 * impact * modifier(e, 'crisisLoss', 1) * modifier(e, 'cutLoss', 1) *
      (e.attributes.loyalty >= 75 ? 0.75 : 1)
    return { employeeId: e.id, salary, savings: e.salary - salary, morale: clamp(e.morale - loss),
      loyalty: clamp(e.attributes.loyalty - 3 * impact, 1) }
  })
  return { employees, cooldownDays, monthlySavings: employees.reduce((sum, e) => sum + e.savings, 0) }
}

export function previewLayoff(s: GameState, employeeId: string) {
  const e = s.employees.find(x => x.id === employeeId)
  check(e, 'Unknown employee')
  const years = (s.gameDay - e.hiredDay) / balance.time.daysPerYear
  const severance = Math.round(e.salary * clamp(0.5 * years, 0.5, 6))
  const totalCost = severance + e.owedArrears
  return { severance, owedArrears: e.owedArrears, totalCost, affordable: s.company.cash >= totalCost }
}

export function salvageValue(price: number, ageMonths: number) {
  return Math.floor(price * Math.max(0.25, 0.65 - 0.01 * ageMonths))
}

export function previewSellEquipment(s: GameState, equipmentId: string) {
  const item = s.equipment.find(x => x.id === equipmentId)
  check(item, 'Unknown or sold equipment')
  const ageMonths = Math.floor((s.gameDay - item.purchasedDay) / balance.time.daysPerMonth)
  const spec = balance.equipment[item.type]
  return { ageMonths, salvage: salvageValue(spec.cost, ageMonths), monthlySavings: spec.maintenance }
}
