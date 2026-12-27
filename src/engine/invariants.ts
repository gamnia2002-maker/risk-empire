import { englishName } from './employees/names'
import { validTraits } from './employees/traits'
import { crisisStage, salvageValue } from './economy/survival'
import { capable, present } from './tasks/delegation'
import { normalizeName } from './clients/nameGenerator'
import { floors, decor, type Floor } from '../data/office'
import { bonusPolicies, ranks, type BonusPolicy } from '../data/career'
import { floorSeats } from './progression/floors'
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
  const staffById = new Map([...s.employees, ...s.resignedEmployees].map(e => [e.id, e]))
  const sold = new Set(s.ledger.flatMap(e => e.kind === 'equipmentSale' ? [e.sourceId] : []))
  const monthlySalaries = new Map<number, number>()
  const prior = new Map<string, LedgerEntry>()
  const records = new Map(s.receivables.map(r => [r.id, r]))
  check(records.size === s.receivables.length, 'Duplicate receivable')
  const balances = new Map<string, number>()
  const last = new Map<string, LedgerEntry>()
  let cash: number = s.company.difficulty === 'challenge' ? balance.challenge.cash : balance.initial.cash
  let rent: number = balance.finance.rent
  let top = 1
  const placed = new Set<string>()
  let lastBonus: BonusPolicy | null = null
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
      if (e.kind === 'spotBonus') {
        const employee = s.employees.find(x => x.id === e.sourceId) ?? s.resignedEmployees.find(x => x.id === e.sourceId)
        check(employee && employee.hiredDay <= e.day && (employee.resignedDay ?? e.day) >= e.day, 'Invalid spot bonus')
      } else if (e.kind === 'annualBonus') {
        const policy = e.sourceId as BonusPolicy
        check(monthlySalaries.has(e.day) && e.day > 0 && e.day % balance.time.daysPerYear === 0 && Object.hasOwn(bonusPolicies, policy) &&
          e.amount === Math.max(1, rate(monthlySalaries.get(e.day) ?? 0, bonusPolicies[policy].bps)), '年終獎金金額錯誤')
        lastBonus = policy
      } else if (e.kind === 'floorExpansion' || e.kind === 'expansion') {
        const floor = ++top as Floor
        check(floors[floor] && e.amount === floors[floor].cost && (e.kind === 'expansion'
          ? floor === 2 && s.processedCommandIds.includes(e.sourceId)
          : key === 'floor_expand_' + floor), '擴建紀錄錯誤')
        rent += floors[floor].rent
      } else if (e.kind === 'decor') {
        const item = s.office.decor.find(i => key === `decor_${i.decorId}_f${i.floor}`)
        check(item && item.floor <= top && e.amount === decor[item.decorId].cost, '家具紀錄錯誤')
        placed.add(key)
      } else if (e.kind === 'eventExpense' || e.kind === 'eventIncome') {
        const event = s.events.history.find(x => x.eventInstanceId === e.sourceId)
        check(event && event.resolvedDay === e.day && event.resolvedEffects.some(x => x.code === 'CASH' &&
          x.delta === (e.kind === 'eventIncome' ? e.amount : -e.amount)), 'Unverified event cash')
      } else if (e.kind === 'equipment' || e.kind === 'recruitment') {
        check(s.processedCommandIds.includes(e.sourceId), 'Unknown purchase')
        if (e.kind === 'equipment') {
          const item = s.equipment.find(i => i.id === e.sourceId)
          check(item ? item.purchasedDay === e.day && e.amount === balance.equipment[item.type].cost :
            sold.has(e.sourceId) && Object.values(balance.equipment).some(spec => spec.cost === e.amount), 'Invalid equipment cost')
        }
      } else if (e.kind === 'severance' || e.kind === 'arrearsRepayment') {
        const employee = staffById.get(e.sourceId)
        check(employee && employee.hiredDay <= e.day, 'Unknown payment recipient')
        if (e.kind === 'severance') {
          const years = (e.day - employee.hiredDay) / balance.time.daysPerYear
          check(employee.resignedDay === e.day && e.amount === Math.round(employee.salary *
            Math.max(0.5, Math.min(6, 0.5 * years))), 'Invalid severance')
        }
      } else if (e.kind === 'equipmentSale') {
        const purchase = prior.get('purchase:' + e.sourceId)
        check(purchase?.kind === 'equipment' && !s.equipment.some(i => i.id === e.sourceId) &&
          e.amount === salvageValue(purchase.amount, Math.floor((day - purchase.day) / balance.time.daysPerMonth)), 'Invalid sale')
      } else if (e.kind === 'payroll' && !reversed) {
        const employee = s.employees.find(x => x.id === e.sourceId)
        // Departed staff are absent from the roster, but retain their original payroll IDs.
        check(employee ? employee.hiredDay <= e.day :
          balance.initial.employees.some(x => x.id === e.sourceId) || /^candidate-[1-9]\d*$/.test(e.sourceId), 'Invalid payroll')
        monthlySalaries.set(e.day, (monthlySalaries.get(e.day) ?? 0) + e.amount)
      } else if (e.kind === 'rent' || e.kind === 'overhead' || e.kind === 'personnelCost') {
        check(e.sourceId === s.office.id, 'Unknown office')
        if (e.kind === 'rent') check(e.amount === rent, 'Invalid rent')
        if (e.kind === 'overhead') check(e.amount === balance.finance.overhead, 'Invalid overhead')
        if (e.kind === 'personnelCost') check(e.amount === rate(e.grossPayroll ?? monthlySalaries.get(e.day) ?? 0,
          balance.finance.personnelCostBps), 'Invalid personnel cost')
      } else if (e.kind === 'maintenance') {
        const item = s.equipment.find(i => i.id === e.sourceId)
        const cost = prior.get('purchase:' + e.sourceId)?.amount
        const spec = item ? balance.equipment[item.type] : Object.values(balance.equipment).find(x => x.cost === cost)
        check(spec && !prior.has('equipmentSale:' + e.sourceId) && e.amount === spec.maintenance, 'Invalid maintenance')
      }
    }
    prior.set(key, entry)
  }
  check(lastBonus === s.lastBonusPolicy && top === s.office.unlockedFloors.length &&
    placed.size === s.office.decor.length, '辦公室或獎金紀錄不符')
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
  const c = s.company
  const stage = crisisStage(s)
  check(c.crisisStage === stage && c.status === (!s.employees.length ? 'bankrupt' :
    stage === 'normal' ? 'operating' : 'crisis'), 'Invalid crisis status')
  check(c.cash < 0 ? c.crisisSinceDay !== null && c.crisisSinceDay <= s.gameDay &&
    c.negativeCashDays === s.gameDay - c.crisisSinceDay + 1 :
    c.crisisSinceDay === null && c.negativeCashDays === 0, 'Invalid cash duration')
  check(englishName(c.ceoName) && (c.lastSalaryCutDay === null || c.lastSalaryCutDay <= s.gameDay), 'Invalid CEO settings')
  const people = [...s.employees, ...s.resignedEmployees, ...s.candidates]
  check(new Set(people.map(e => e.name)).size === people.length, 'Duplicate employee name')
  for (const e of people) {
    check(validTraits(e.traits) && e.trait === (e.traits[0] ?? null), 'Invalid traits')
    check(englishName(e.name), 'Invalid employee name')
  }
  for (const e of [...s.employees, ...s.resignedEmployees]) {
    check(Number.isSafeInteger(e.baseSalary) && e.baseSalary > 0 && Number.isSafeInteger(e.owedArrears) &&
      e.owedArrears >= 0 && (e.owedArrears ? c.everHadArrears && e.enduredArrears &&
        e.arrearsSinceDay !== null && e.arrearsSinceDay <= s.gameDay && e.arrearsDays > 0 :
        e.arrearsSinceDay === null && !e.arrearsDays), 'Invalid salary arrears')
  }
  const staff = new Map(s.employees.map(e => [e.id, e]))
  for (const e of s.employees) {
    check(e.employmentStatus === 'active' && e.resignedDay === null, 'Inactive employee on roster')
    check(present(e) ? e.absenceStartDay === null && e.absenceEndDay === null :
      e.absenceStartDay !== null && e.absenceStartDay <= s.gameDay && e.absenceEndDay !== null &&
      e.absenceEndDay > s.gameDay, 'Invalid attendance')
  }
  for (const e of s.resignedEmployees) check(e.employmentStatus === 'resigned' && e.resignedDay !== null &&
    e.resignedDay <= s.gameDay && !staff.has(e.id) && !e.seatId && !e.floorId, 'Invalid departure')
  for (const t of s.tasks) {
    for (const id of t.assignedEmployeeIds) {
      const e = staff.get(id)
      check(e && present(e) && capable(e, t) && (e.department === t.department || t.delegateId === id),
        'Unavailable or unqualified assignee')
    }
    check(!!t.delegateId === !!t.delegationK && !!t.delegationEffectsApplied ===
      (t.status === 'completed' && !!t.delegateId), 'Invalid delegation')
  }
  const names = new Set<string>()
  for (const c of s.clients) {
    check(c.name === c.companyNameZh && c.companyNameZh.startsWith(c.shortNameZh) &&
      c.companyNameEn.startsWith(c.shortNameEn), 'Invalid company name')
    for (const key of new Set([c.companyNameZh, c.companyNameEn, c.shortNameZh, c.shortNameEn].map(normalizeName))) {
      check(!names.has(key), 'Duplicate company name')
      names.add(key)
    }
    check((!c.primaryOwnerId || staff.has(c.primaryOwnerId)) && (!c.backupOwnerId ||
      staff.has(c.backupOwnerId) && c.backupOwnerId !== c.primaryOwnerId) &&
      (!c.activeDelegateId || s.employees.some(e => e.id === c.activeDelegateId && present(e))), 'Invalid owner')
  }
  check(s.recentOfficeActivities.length <= 80 && s.recentOfficeActivities.every(a => a.day <= s.gameDay), 'Invalid activity')
  check(new Set(s.pendingServiceRequests.map(r => r.clientId)).size === s.pendingServiceRequests.length &&
    s.pendingServiceRequests.every(r => r.createdDay <= s.gameDay && s.clients.some(c => c.id === r.clientId &&
      c.status !== 'lost') && s.tasks.some(t => t.id === r.taskId && t.clientId === r.clientId && !('closedDay' in t))),
    'Invalid pending service request')
  check(s.company.name.trim(), 'Empty company name')
  check(['standard', 'challenge'].includes(s.company.difficulty), 'Invalid difficulty')
  check(new Set(s.achievements.map(a => a.id)).size === s.achievements.length, 'Duplicate achievement')
  check(new Set(s.annualReviews.map(r => r.year)).size === s.annualReviews.length, 'Duplicate annual review')
  check(s.reviewLedgerStart <= s.ledger.length && s.zeroBacklogStreakDays <= s.gameDay, 'Invalid counters')
  for (const r of s.annualReviews) {
    check(r.year * balance.time.daysPerYear <= s.gameDay && r.netProfit === r.revenue - r.expenses &&
      Object.values(r.departmentKpis).reduce((n, k) => n + k.headcount, 0) === r.headcount, 'Invalid annual review')
  }
  const { unlockedFloors, headcountCap, expanded } = s.office
  check(unlockedFloors.length === s.office.floors.length && expanded === (unlockedFloors.length > 1) &&
    headcountCap === floors[unlockedFloors.at(-1)!].cap && unlockedFloors.every((n, i) => {
      const f = s.office.floors[i]!
      const seats = floorSeats(n)
      return n === i + 1 && f.id === n && f.status === 'active' && f.seatIds.length === seats.length &&
        seats.every((seat, index) => f.seatIds[index] === seat)
    }), '樓層配置錯誤')
  check(s.employees.every(e => ranks.some(r => r.id === e.rank && e.experience >= r.experience)),
    '職級與經驗不符')
  const heads = s.employees.filter(e => e.isDepartmentHead)
  check(heads.every(e => e.rank === 'department_head') && new Set(heads.map(e => e.department)).size === heads.length,
    '主管指派錯誤')
  check(s.employees.every(e => s.office.floors[e.floorId - 1]?.seatIds.includes(e.seatId)) &&
    new Set(s.employees.map(e => e.seatId)).size === s.employees.length, '座位配置錯誤')
  for (const c of s.clients) check(validTeam(s, c.taskForce), 'Invalid task force')
  for (const e of s.employees) check(supports(e.department, e.specialty), 'Invalid specialty')
  for (const e of people)
    check(e.specialtyProficiency >= 0.8 && e.specialtyProficiency <= 1.3, 'Invalid proficiency')
  for (const e of people) for (const a of attributes) {
    const n = e.attributes[a]
    check(Number.isInteger(a === 'loyalty' ? n * 2 : n) && n >= 1 && n <= 100, 'Invalid attribute')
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
