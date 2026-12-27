import type { GameState, LedgerEntry } from '../types'
import { gameMonth, gameYear } from '../clock'

export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

export function rate(amount: number, bps: number) {
  check(Number.isSafeInteger(amount) && amount >= 0 && Number.isInteger(bps) && bps >= 0 && bps <= 10000, 'Invalid rate')
  return Number((BigInt(amount) * BigInt(bps) + 5000n) / 10000n)
}

export function cashDelta(entry: LedgerEntry, prior: ReadonlyMap<string, LedgerEntry>): number {
  const { amount, transactionKey: key, kind, day } = entry
  check(Number.isSafeInteger(amount) && amount > 0 && Number.isSafeInteger(day) && day >= 0, 'Invalid posting')
  switch (kind) {
    case 'revenue': case 'writeOff': return 0
    case 'collection': return amount
    case 'reversal': {
      const original = prior.get(entry.reversesKey)
      check(original && original.kind !== 'reversal' && original.amount === amount &&
        key === 'reversal:' + entry.reversesKey, 'Invalid reversal')
      return -cashDelta(original, prior)
    }
    case 'arrearsRepayment':
      check(key.startsWith('arrears:' + entry.sourceId + ':'), 'Invalid repayment')
      return -amount
    case 'severance': case 'equipmentSale':
      check(key === kind + ':' + entry.sourceId, 'Invalid survival transaction')
      return kind === 'equipmentSale' ? amount : -amount
    case 'spotBonus':
      check(key === 'spot-bonus:' + entry.sourceId + ':d' + day, 'Invalid spot bonus')
      return -amount
    case 'annualBonus': case 'floorExpansion': case 'decor':
      check(kind === 'annualBonus' ? key === 'annual_bonus_y' + gameYear(day) : key === entry.sourceId, '交易鍵無效')
      return -amount
    case 'equipment': case 'expansion': case 'recruitment':
      check(key === 'purchase:' + entry.sourceId, 'Invalid purchase')
      return -amount
    case 'eventIncome': case 'eventExpense':
      check(key === kind + ':' + entry.sourceId, 'Invalid event')
      return kind === 'eventIncome' ? amount : -amount
    case 'payroll': case 'personnelCost': case 'rent': case 'overhead': case 'maintenance':
      check(key === [kind, entry.sourceId, gameMonth(day)].join(':'), 'Invalid monthly key')
      return -amount
    default: throw new Error('Unsupported broker transaction')
  }
}

export function post(state: GameState, entry: LedgerEntry) {
  const prior = new Map(state.ledger.map(e => [e.transactionKey, e]))
  if (prior.has(entry.transactionKey)) return false
  check(entry.day >= (state.ledger.at(-1)?.day ?? 0), 'Out-of-order posting')
  const cash = state.company.cash + cashDelta(entry, prior)
  check(Number.isSafeInteger(cash), 'Cash overflow')
  if (entry.kind === 'reversal') {
    const original = prior.get(entry.reversesKey)!
    if ('receivableId' in original) {
      const index = state.receivables.findIndex(r => r.id === original.receivableId)
      const r = state.receivables[index]
      check(r, 'Missing reversal target')
      if (original.kind === 'revenue') {
        check(r.status === 'open' && r.amount === original.amount, 'Reverse settlements first')
        state.receivables[index] = { ...r, status: 'writtenOff', amount: 0,
          settlementKey: entry.transactionKey, settledDay: entry.day }
      } else {
        const { id, source, revenueKey, recognizedDay, dueDay } = r
        state.receivables[index] = { id, source, revenueKey, recognizedDay, dueDay,
          status: 'open', amount: r.amount + original.amount }
      }
    }
  }
  state.ledger = [...state.ledger, Object.freeze({ ...entry })]
  state.company.cash = cash
  return true
}

export function profitSince(s: GameState, afterDay: number) {
  const effects = new Map<string, number>()
  let profit = 0
  for (const e of s.ledger) {
    let effect: number
    switch (e.kind) {
      case 'collection': effect = 0; break
      case 'revenue': case 'equipmentSale': case 'eventIncome': effect = e.amount; break
      case 'reversal': effect = -effects.get(e.reversesKey)!; break
      default: effect = -e.amount
    }
    effects.set(e.transactionKey, effect)
    if (e.day > afterDay) profit += effect
  }
  return profit
}

export function purchase(s: GameState, sourceId: string, kind: 'equipment' | 'recruitment' | 'expansion', amount: number) {
  check(s.company.cash >= amount, 'Insufficient cash')
  check(post(s, { kind, amount, day: s.gameDay, transactionKey: 'purchase:' + sourceId, sourceId }), 'Duplicate purchase')
}
