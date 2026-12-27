import { balance } from '../../data/balance'
import { gameYear } from '../clock'
import type { AnnualReviewSnapshot, GameState, LedgerEntry } from '../types'

export function getYearToDateReview(s: GameState): AnnualReviewSnapshot {
  const year = gameYear(s.gameDay)
  const closed = s.annualReviews.find(r => r.year === year)
  if (closed) return closed
  const previousClose = (year - 1) * balance.time.daysPerYear
  const hasPriorReview = s.annualReviews.some(r => r.year === year - 1)
  const prior = new Map<string, LedgerEntry>()
  let revenue = 0
  let expenses = 0
  for (const [index, entry] of s.ledger.entries()) {
    prior.set(entry.transactionKey, entry)
    if (hasPriorReview ? index < s.reviewLedgerStart : year > 1 && entry.day <= previousClose) continue
    const original = entry.kind === 'reversal' ? prior.get(entry.reversesKey)! : entry
    const amount = entry.kind === 'reversal' ? -entry.amount : entry.amount
    if (original.kind === 'revenue' || original.kind === 'equipmentSale') revenue += amount
    else if (original.kind !== 'collection' && original.kind !== 'eventIncome') expenses += amount
  }
  const kpi = () => ({ headcount: 0, completedTasks: 0 })
  const departmentKpis = { CE: kpi(), RI: kpi(), Operation: kpi(), Claim: kpi() }
  const active = s.employees.filter(e => e.employmentStatus === 'active')
  for (const e of active) departmentKpis[e.department].headcount++
  for (const t of s.tasks) if (t.status === 'completed' && gameYear(t.closedDay) === year)
    departmentKpis[t.department].completedTasks++
  const byTerm = new Map(s.policies.map(p => [p.clientId + ':' + p.term, p]))
  let decisions = 0
  let renewed = 0
  for (const p of s.policies) {
    if (p.status !== 'expired') continue
    const next = byTerm.get(p.clientId + ':' + (p.term + 1))
    if (gameYear(p.decidedDay ?? next?.startDay ?? p.expiryDay) !== year) continue
    decisions++
    if (next) renewed++
  }
  const leads = s.opportunities.filter(o => o.status !== 'open' && gameYear(o.decidedDay ?? o.createdDay) === year)
  return { year, reputation: s.company.reputation, revenue, expenses, netProfit: revenue - expenses,
    renewalRate: decisions ? renewed / decisions : 0,
    conversionRate: leads.length ? leads.filter(o => o.status === 'won').length / leads.length : 0,
    headcount: active.length, companyLevel: s.progression.level,
    activeClients: s.clients.filter(c => c.status === 'active').length, cashEnd: s.company.cash, departmentKpis }
}

export function closeYear(s: GameState) {
  if (!s.gameDay || s.gameDay % balance.time.daysPerYear !== 0) return
  if (s.annualReviews.some(r => r.year === gameYear(s.gameDay))) return
  s.annualReviews.push(getYearToDateReview(s))
  // Commands after closing can still post on the same calendar day.
  s.reviewLedgerStart = s.ledger.length
}
