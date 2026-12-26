import { balance } from '../data/balance'
import { supports, validTeam } from './brokerage'
import { attributes } from './employees/attributes'
import { cashDelta, check, rate } from './economy/ledger'
import { revenueTerms, settlementKey } from './economy/receivables'
import type { GameState, LedgerEntry } from './types'

export function probability(n: number) {
  check(Number.isFinite(n) && n >= 0 && n <= 1, 'Invalid probability')
  return n
}

function finite(x: unknown) {
  if (typeof x === 'number') check(Number.isFinite(x), 'Non-finite value')
  if (x && typeof x === 'object') for (const [key, value] of Object.entries(x)) {
    if (/probability$|chance$/i.test(key)) probability(value)
    finite(value)
  }
}

export function replayLedger(s: GameState) {
  const monthlySalaries = new Map<number, number>()
  const prior = new Map<string, LedgerEntry>()
  const records = new Map(s.receivables.map(r => [r.id, r]))
  check(records.size === s.receivables.length, 'Duplicate receivable')
  const balances = new Map<string, number>()
  const last = new Map<string, LedgerEntry>()
  let cash: number = balance.initial.cash
  let day = 0
  for (const entry of s.ledger) {
    const key = entry.transactionKey
    check(!prior.has(key) && entry.day >= day && entry.day <= s.gameDay, 'Duplicate or out-of-order transaction')
    day = entry.day
    cash += cashDelta(entry, prior)
    check(Number.isSafeInteger(cash), 'Cash overflow')
    const reversed = entry.kind === 'reversal'
    const e = reversed ? prior.get(entry.reversesKey)! : entry
    if ('receivableId' in e) {
      const r = records.get(e.receivableId)
      check(r, 'Missing receivable')
      const previous = balances.get(r.id)
      if (e.kind === 'revenue') {
        const terms = revenueTerms(s, r.source)
        check(terms.key === r.revenueKey && terms.key === e.transactionKey && terms.amount === e.amount &&
          r.recognizedDay === e.day && r.dueDay === e.day + balance.finance.receivableDays[r.source.kind] &&
          (!terms.policy || terms.policy.commissionStatus === 'recognized'), 'Invalid revenue')
        if (!reversed) check(previous === undefined, 'Duplicate revenue')
      } else {
        const base = settlementKey(e.kind, r)
        check(previous !== undefined && (e.transactionKey === base ||
          (e.transactionKey.startsWith(base + ':') && e.transactionKey.length > base.length + 1)), 'Invalid settlement')
      }
      const amount = (previous ?? 0) + (e.kind === 'revenue' ? 1 : -1) * (reversed ? -1 : 1) * e.amount
      check(amount >= 0 && Number.isSafeInteger(amount), 'Overpayment')
      balances.set(r.id, amount)
      last.set(r.id, entry)
    } else if ('sourceId' in e) {
      if (e.kind === 'eventExpense' || e.kind === 'eventIncome') {
        const event = s.events.history.find(x => x.eventInstanceId === e.sourceId)
        check(event && event.resolvedDay === e.day && event.resolvedEffects.some(x => x.code === 'CASH' &&
          x.delta === (e.kind === 'eventIncome' ? e.amount : -e.amount)), 'Unverified event cash')
      } else if (e.kind === 'equipment' || e.kind === 'expansion' || e.kind === 'recruitment') {
        check(s.processedCommandIds.includes(e.sourceId), 'Unknown purchase')
        if (e.kind === 'equipment') {
          const item = s.equipment.find(i => i.id === e.sourceId)
          check(item && item.purchasedDay === e.day && e.amount === balance.equipment[item.type].cost, 'Invalid equipment cost')
        }
        if (e.kind === 'expansion') check(s.office.expanded && e.amount === balance.office.expansionCost, 'Invalid expansion')
      } else if (e.kind === 'payroll' && !reversed) {
        const employee = s.employees.find(x => x.id === e.sourceId)
        // Departed staff are absent from the roster, but retain their original payroll IDs.
        check(employee ? employee.hiredDay <= e.day :
          balance.initial.employees.some(x => x.id === e.sourceId) || /^candidate-[1-9]\d*$/.test(e.sourceId), 'Invalid payroll')
        monthlySalaries.set(e.day, (monthlySalaries.get(e.day) ?? 0) + e.amount)
      } else if (e.kind === 'rent' || e.kind === 'overhead' || e.kind === 'personnelCost') {
        check(e.sourceId === s.office.id, 'Unknown office')
        if (e.kind === 'rent') check(e.amount === balance.finance.rent ||
          (s.office.expanded && e.amount === balance.office.expandedRent), 'Invalid rent')
        if (e.kind === 'overhead') check(e.amount === balance.finance.overhead, 'Invalid overhead')
        if (e.kind === 'personnelCost') check(e.amount === rate(monthlySalaries.get(e.day) ?? 0,
          balance.finance.personnelCostBps), 'Invalid personnel cost')
      } else if (e.kind === 'maintenance') {
        const item = s.equipment.find(i => i.id === e.sourceId)
        check(item && e.amount === balance.equipment[item.type].maintenance, 'Invalid maintenance')
      }
    }
    prior.set(key, entry)
  }
  check(cash === s.company.cash, 'Cash mismatch')
  for (const r of records.values()) {
    const end = last.get(r.id)
    check(end && balances.get(r.id) === r.amount, 'Receivable mismatch')
    if (r.status === 'open') check(r.amount > 0, 'Empty receivable')
    else check(!r.amount && end.transactionKey === r.settlementKey && end.day === r.settledDay &&
      (r.status === 'collected' ? end.kind === 'collection' : end.kind === 'writeOff' || end.kind === 'reversal'),
    'Incorrect settlement')
  }
  for (const p of s.policies) if (p.commissionStatus === 'recognized')
    check(prior.get(['revenue', p.id, p.term, 'CE'].join(':'))?.kind === 'revenue', 'Missing commission')
}

export function assertInvariants(s: GameState) {
  finite(s)
  for (const c of s.clients) check(validTeam(s, c.taskForce), 'Invalid task force')
  for (const e of s.employees) check(supports(e.department, e.specialty), 'Invalid specialty')
  for (const e of [...s.employees, ...s.candidates])
    check(e.specialtyProficiency >= 0.8 && e.specialtyProficiency <= 1.3, 'Invalid proficiency')
  for (const e of [...s.employees, ...s.candidates]) for (const a of attributes) {
    const n = e.attributes[a]
    check(Number.isInteger(n) && n >= 1 && n <= 100, 'Invalid attribute')
  }
  for (const p of s.policies) rate(p.premium, p.commissionBps)
  for (const p of s.placements) rate(p.cededPremium, p.brokerageBps)
  for (const o of s.opportunities) {
    probability(o.difficulty)
    check(o.difficulty <= balance.market.difficulty[1], 'Invalid difficulty')
  }
  for (const n of [s.company.reputation, s.company.culture, s.company.marketRelationship, s.company.operationalRisk,
    ...s.employees.flatMap(e => [e.fatigue, e.morale]), ...s.clients.map(c => c.trust)])
    check(n >= 0 && n <= 100, 'Invalid score')
  replayLedger(s)
}
