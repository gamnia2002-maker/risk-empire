import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { simulationSession } from '../../src/engine/simulation'
import { assertInvariants, replayLedger } from '../../src/engine/invariants'
import { check, cashDelta } from '../../src/engine/economy/ledger'
import type { GameState, LedgerEntry } from '../../src/engine/types'
import { decide, manage, strategies, type Strategy } from './strategies'

function auditor() {
  const prior = new Map<string, LedgerEntry>()
  const achievements = new Set<string>()
  const choices = new Set<string>()
  const commissions = new Set<string>()
  let cash = 3000000
  let checked = 0
  const contributions = new Map<string, number>()
  return (s: GameState, presentAtWork: Set<string>) => {
    for (let i = prior.size; i < s.ledger.length; i++) {
      const entry = s.ledger[i]!
      check(!prior.has(entry.transactionKey), 'Duplicate transaction')
      cash += cashDelta(entry, prior)
      prior.set(entry.transactionKey, entry)
    }
    for (; checked < s.receivables.length; checked++) {
      const { source } = s.receivables[checked]!
      if (source.kind === 'fee') continue
      const key = source.kind === 'brokerage' ? source.placementId : source.policyId + ':' + source.term
      check(!commissions.has(key), 'Duplicate commission')
      commissions.add(key)
    }
    for (let i = choices.size; i < s.events.history.length; i++) {
      const key = s.events.history[i]!.eventInstanceId
      check(!choices.has(key), 'Repeated decision')
      choices.add(key)
    }
    for (let i = achievements.size; i < s.achievements.length; i++) {
      const { id } = s.achievements[i]!
      check(!achievements.has(id), 'Repeated achievement')
      achievements.add(id)
    }
    check(s.annualReviews.length === Math.floor(s.gameDay / 360), 'Missing or duplicate review')
    check((s.company.status === 'bankrupt') === !s.employees.length, 'Incorrect bankruptcy')
    check(s.company.cash <= 0 || [...s.employees, ...s.resignedEmployees].every(e => !e.owedArrears),
      'Available cash left unpaid')
    check(s.company.cash === cash && Number.isSafeInteger(cash), 'Daily cash mismatch')
    const floor = s.office.floors[0]
    check(s.employees.length <= s.office.headcountCap &&
      s.employees.every(e => s.office.floors[e.floorId - 1]?.seatIds.includes(e.seatId)) &&
      new Set(s.employees.map(e => e.seatId)).size === s.employees.length &&
      s.equipment.every(i => floor.slotIds.includes(i.slotId)) &&
      new Set(s.equipment.map(i => i.slotId)).size === s.equipment.length, 'Capacity exceeded')
    for (const c of s.clients) check(c.trust >= 0 && c.trust <= 100 &&
      c.activePolicyIds.length === Number(c.status === 'active'), 'Client mismatch')
    for (const p of s.policies) if (p.status === 'active')
      check(s.clients.find(c => c.id === p.clientId)?.activePolicyIds[0] === p.id, 'Policy mismatch')
    for (const e of s.employees) check(e.morale >= 0 && e.morale <= 100 && e.fatigue >= 0 && e.fatigue <= 100, 'Invalid staff')
    for (const t of s.tasks) {
      if ('closedDay' in t && t.closedDay !== s.gameDay) continue
      for (let i = contributions.get(t.id) ?? 0; i < t.contributions.length; i++) {
        const id = t.contributions[i]!.employeeId
        check(presentAtWork.has(id), 'Absent worker produced work')
      }
      if ('closedDay' in t) {
        contributions.delete(t.id)
        continue
      }
      contributions.set(t.id, t.contributions.length)
      check(t.assignedEmployeeIds.every(id => s.employees.some(e => e.id === id &&
        e.employmentStatus === 'active' && e.attendanceStatus === 'present')), 'Absent worker assigned')
      check(t.completedWU >= 0 && t.completedWU < t.requiredWU && Number.isFinite(t.requiredWU), 'Invalid task')
      check(t.status !== 'waiting' || t.reviewDay > s.gameDay, 'Stuck waiting')
    }
    if (s.gameDay % 30 === 0) replayLedger(s)
  }
}

function play(strategy: Strategy, seed: number) {
  const run = simulationSession(seed)
  const s = run.state
  const audit = auditor()
  const clients = () => s.clients.filter(c => c.status === 'active').length
  let yearOne: number | null = null
  const decisions: number[] = []
  let previous = 0
  for (let day = 1; day <= 1080 && s.company.status !== 'bankrupt'; day++) {
    if (day % 30 === 1) manage(run,strategy)
    run.tick()
    // An evening decision may grant paid leave starting after this shift.
    const presentAtWork = new Set(s.employees.filter(e => e.employmentStatus === 'active' &&
      e.attendanceStatus === 'present').map(e => e.id))
    decide(run,strategy)
    check(s.gameDay === day && !s.events.pending.length && !s.events.priorityQueue.length, 'Simulation stalled')
    audit(s, presentAtWork)
    if (day === 360) yearOne = clients()
    if (day % 30 === 0) {
      decisions.push(s.events.history.length - previous)
      previous = s.events.history.length
    }
  }
  assertInvariants(s)
  const bankrupt = s.company.status === 'bankrupt'
  if (bankrupt) {
    const day = s.gameDay
    run.tick()
    check(s.gameDay === day, 'Bankruptcy failed to terminate')
  }
  const backlog = s.tasks.filter(t => !('closedDay' in t))
  return { strategy, seed, days:s.gameDay, bankrupt, cash:s.company.cash, reputation:s.company.reputation,
    promotions:s.processedCommandIds.filter(id => id.startsWith('promote-')).length,
    floors:s.office.unlockedFloors.length, bonuses:s.ledger.filter(e => e.kind === 'annualBonus').length,
    achievements:s.achievements.length, reviews:s.annualReviews.length,
    yearOne, clients:clients(), staff:s.employees.length, renewals:s.policies.filter(p => p.term > 1).length,
    matured:s.policies.filter(p => p.status === 'expired').length,
    wins:s.opportunities.filter(o => o.status === 'won').length, closed:s.opportunities.filter(o => o.status !== 'open').length,
    events:s.events.history.length, decisions, backlog:backlog.length,
    oldest:Math.max(0,...backlog.map(t => s.gameDay - t.createdDay)) }
}

const sum = (a: number[]) => a.reduce((n,x) => n+x,0)
const mean = (a: number[]) => +(sum(a) / a.length).toFixed(2)
function median(a: number[]) {
  a.sort((x,y) => x-y)
  return a.length ? (a[Math.floor(a.length/2)]! + a[Math.floor((a.length-1)/2)]!) / 2 : null
}

test('300 runs reconcile cash daily with no invariant failures or duplicate commissions', () => {
  const results = strategies.flatMap(strategy => Array.from({ length:100 }, (_,i) => play(strategy,i+1)))
  expect(results).toHaveLength(300)
  const summary = strategies.map(strategy => {
    const rows = results.filter(r => r.strategy === strategy)
    const ratio = (n: 'renewals' | 'wins', d: 'matured' | 'closed') =>
      +(100 * sum(rows.map(r => r[n])) / sum(rows.map(r => r[d]))).toFixed(2)
    return { strategy, bankruptPct:rows.filter(r => r.bankrupt).length, medianCash:median(rows.map(r => r.cash)),
      meanCash:mean(rows.map(r => r.cash)), meanRep:mean(rows.map(r => r.reputation)),
      renewalPct:ratio('renewals','matured'), newPct:ratio('wins','closed'),
      clients12:median(rows.flatMap(r => r.yearOne === null ? [] : [r.yearOne])),
      clientsEnd:median(rows.map(r => r.clients)), staffEnd:median(rows.map(r => r.staff)),
      monthlyEvents:median(rows.flatMap(r => r.decisions)), events:median(rows.map(r => r.events)),
      backlog:median(rows.map(r => r.backlog)), oldest:Math.max(...rows.map(r => r.oldest)), days:sum(rows.map(r => r.days)) }
  })
  console.table(summary)
  mkdirSync('artifacts/simulation',{ recursive:true })
  writeFileSync('artifacts/simulation/results.json',JSON.stringify(results,null,2)+'\n')
  writeFileSync('artifacts/simulation/summary.csv',[Object.keys(summary[0]!).join(','),
    ...summary.map(row => Object.values(row).join(','))].join('\n')+'\n')

  const baseline = { conservative: [97,45.21], balanced: [89,61.83], aggressive: [46,74.36] } as const
  const survival = { conservative: [93,100], balanced: [78,95], aggressive: [30,80] } as const
  for (const row of summary) {
    const within = (metric: string, value: number | null, min: number, max: number) => {
      const label = row.strategy + ' ' + metric
      expect(value, label).toBeGreaterThanOrEqual(min)
      expect(value, label).toBeLessThanOrEqual(max)
    }
    const [survived, converted] = baseline[row.strategy]
    within('relative survival', (100 - row.bankruptPct) / survived, 0.95, 1.05)
    within('relative conversion', row.newPct / converted, 0.95, 1.05)
    const [min, max] = survival[row.strategy]
    within('survival', 100 - row.bankruptPct, min, max)
    within('conversion', row.newPct, row.strategy === 'conservative' ? 44 : 40, 75)
    within('renewal', row.renewalPct, row.strategy === 'balanced' ? 78 : 70, 90)
    within('oldest open task', row.oldest, 0, 90)
    if (row.strategy === 'balanced') {
      within('month-12 clients', row.clients12, 15, 30)
      within('ending staff', row.staffEnd, 6, 12)
      within('monthly decisions', row.monthlyEvents, 2, 6)
    }
  }
}, 300000)
