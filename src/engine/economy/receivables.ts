import { repayArrears } from './survival'
import { balance } from '../../data/balance'
import type { GameState, Receivable, RevenueSource } from '../types'
import { check, post, rate } from './ledger'

export function revenueTerms(s: GameState, source: RevenueSource) {
  if (source.kind === 'fee') {
    const t = s.tasks.find(t => t.id === source.serviceId)
    check(t?.type === 'consulting' && t.status === 'completed' && t.agreedFee, 'Unconfirmed service')
    return { key: 'revenue:' + t.id + ':FEE', amount: t.agreedFee }
  }
  if (source.kind === 'brokerage') {
    const p = s.placements.find(p => p.id === source.placementId)
    check(p?.kind === 'facultative' && p.mandateId.trim() && p.incomeEligible &&
      p.status === 'confirmed' && p.operationConfirmed, 'Ineligible placement')
    return { key: 'revenue:' + p.id + ':RI', amount: rate(p.cededPremium, p.brokerageBps) }
  }
  check(source.kind === 'new' || source.kind === 'renewal', 'Unsupported revenue source')
  const p = s.policies.find(p => p.id === source.policyId && p.term === source.term)
  check(p && p.commissionStatus !== 'recognizedBeforeStart' && p.clientConfirmed &&
    p.insurerConfirmed && p.operationConfirmed && (p.status === 'active' || p.status === 'expired' ||
      p.status === 'cancelled'), 'Unconfirmed policy')
  return { key: ['revenue', p.id, p.term, 'CE'].join(':'), amount: rate(p.premium, p.commissionBps), policy: p }
}

export function recognizeRevenue(s: GameState, source: RevenueSource, day = s.gameDay) {
  const { key, amount, policy } = revenueTerms(s, source)
  check(Number.isSafeInteger(day + balance.finance.receivableDays[source.kind]), 'Due day overflow')
  if (policy && (policy.commissionStatus !== 'pending' || policy.status !== 'active')) return false
  const id = 'ar:' + key
  if (!post(s, { kind: 'revenue', transactionKey: key, receivableId: id, amount, day })) return false
  if (policy) policy.commissionStatus = 'recognized'
  s.receivables.push({ id, source: { ...source }, revenueKey: key, amount, recognizedDay: day,
    dueDay: day + balance.finance.receivableDays[source.kind], status: 'open' })
  return true
}

// Open amount is the remaining balance. The original face value stays in the ledger.
export function settle(s: GameState, id: string, kind: 'collection' | 'writeOff', day: number,
  installment?: { id: string; amount: number }) {
  const index = s.receivables.findIndex(r => r.id === id)
  const r = s.receivables[index]
  if (!r || r.status !== 'open') return false
  check(day >= r.recognizedDay, 'Settlement before recognition')
  const amount = installment?.amount ?? r.amount
  const base = settlementKey(kind, r)
  // A reversed final payment retains its original key forever.
  const retry = s.ledger.some(e => e.kind === 'reversal' && e.reversesKey === base)
  const key = base + (installment ? ':part:' + installment.id : retry ? ':retry:' + s.ledger.length : '')
  if (s.ledger.some(e => e.transactionKey === key)) return false
  check(amount <= r.amount && (!installment || installment.id.length), 'Invalid installment')
  if (!post(s, { kind, transactionKey: key, receivableId: id, amount, day })) return false
  if (kind === 'collection' && s.company.everHadArrears) repayArrears(s)
  r.amount -= amount
  if (!r.amount) s.receivables[index] = { ...r, status: kind === 'collection' ? 'collected' : 'writtenOff',
    settlementKey: key, settledDay: day }
  return true
}

export const settlementKey = (kind: string, r: Receivable) => kind + ':' + r.id

export function collectDue(s: GameState, day: number) {
  for (const r of s.receivables) if (r.status === 'open' && r.dueDay <= day) settle(s, r.id, 'collection', day)
}
