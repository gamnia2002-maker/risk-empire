import { expect, test } from 'vitest'
import { applyCommand, createInitialState } from '../../src/engine/simulation'
import { newChance } from '../../src/engine/clients/acquisition'
import { renewalChance, scheduleRenewal, settleRenewals } from '../../src/engine/clients/renewal'
import { propose } from '../../src/engine/clients/policies'
import { requestPlacement, completeRI } from '../../src/engine/departments/ri'
import { assignWork } from '../../src/engine/tasks/scheduler'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { supports } from '../../src/engine/brokerage'
import type { GameState, RenewalStrategy, RiStance } from '../../src/engine/types'

const team = (s: GameState, clientId: string) => applyCommand(s, { type:'assignTaskForce',
  commandId:'team', clientId, employeeIds:s.employees.map(e => e.id) })

test('specialties follow department constraints through hiring, transfer and dismissal', () => {
  let s = createInitialState(7)
  const candidateId = s.candidates[0]!.id
  s = applyCommand(s, { type:'hireEmployee', commandId:'hire', candidateId, department:'Operation' })
  expect(s.employees.every(e => supports(e.department, e.specialty))).toBe(true)
  const cmd = { type:'assignSpecialty', commandId:'focus', employeeId:'S001', specialty:'marine_logistics' } as const
  expect(() => applyCommand(s, { ...cmd, specialty:'engineering' })).toThrow()
  s = applyCommand(s, cmd)
  expect(s.employees[0]?.specialty).toBe('marine_logistics')
  expect(applyCommand(s, cmd)).toBe(s)
  const assign = { type:'assignTaskForce', commandId:'pair', clientId:'C001', employeeIds:['S001','S002'] } as const
  for (const employeeIds of [['S001','S001'], ['S001','missing'], ['S004',candidateId]])
    expect(() => applyCommand(s, { ...assign, employeeIds })).toThrow()
  s = applyCommand(s, { ...assign, employeeIds:[...assign.employeeIds] })
  const moved = applyCommand(s, { type:'assignEmployeeDepartment', employeeId:'S001', department:'Claim', commandId:'move' })
  expect(supports('Claim', moved.employees[0]!.specialty)).toBe(true)
  expect(moved.clients[0]?.taskForce).toEqual([])
  expect(applyCommand(s, { type:'fireEmployee', employeeId:'S002', commandId:'fire' }).clients[0]?.taskForce).toEqual([])
})

test('matched teams improve both sales checks and major claim throughput without posting cash', () => {
  const s = createInitialState(7)
  const o = s.opportunities[0]!
  const proposal = enqueue(s, 'CE', 'proposal', o.clientId, 1, 0, 20)
  o.difficulty = 0
  const matched = team(s, o.clientId)
  expect(newChance(matched,o,proposal)).toBeGreaterThan(newChance(s,o,proposal))
  const changed = applyCommand(matched, { type:'assignSpecialty', commandId:'change',
    employeeId:'S001', specialty:'marine_logistics' })
  expect(newChance(changed,o,proposal)).toBeLessThan(newChance(matched,o,proposal))
  const c = s.clients[0]!
  scheduleRenewal(s, c, s.policies[0]!)
  const renewal = s.tasks.at(-1)!
  enqueue(s,'Claim','majorClaim',c.id,0,0,60)
  const withTeam = team(s,c.id)
  expect(renewalChance(withTeam,withTeam.clients[0]!,renewal)).toBeGreaterThan(renewalChance(s,c,renewal))
  const work = (state: GameState) => assignWork(state,[state.tasks.at(-1)!],1).assignments[0]!.wu
  expect(work(withTeam)).toBeGreaterThan(work(s))
  expect(withTeam.ledger).toEqual([])
})

function renew(strategy: RenewalStrategy) {
  const s = applyCommand(createInitialState(7), { type:'setRenewalStrategy', clientId:'C001', commandId:'plan', strategy })
  const c = s.clients[0]!, p = s.policies[0]!
  scheduleRenewal(s,c,p)
  const renewal = s.tasks[0]!
  const check = enqueue(s,'Operation','policyCheck',c.id,1,0,p.expiryDay,1,p.id)
  check.caseId = renewal.id
  for (const t of [renewal,check]) Object.assign(t,{ status:'completed', completedWU:t.requiredWU, closedDay:1 })
  s.gameDay = p.expiryDay
  settleRenewals(s, () => 0)
  settleRenewals(s, () => 0)
  expect(s.receivables).toHaveLength(1)
  return { trust:c.trust, margin:s.policies.at(-1)!.commissionBps, work:s.tasks.at(-1)!.requiredWU }
}

test('renewal plans trade margin for service effort and trust exactly once', () => {
  const price = renew('defend_price'), engineering = renew('risk_engineering'), market = renew('restructure_market')
  expect(price.margin).toBeLessThan(market.margin)
  expect(market.margin).toBeLessThan(engineering.margin)
  expect(price.trust).toBeGreaterThan(market.trust)
  expect(engineering.work).toBeGreaterThan(price.work)
})

function negotiate(stance: RiStance, roll: number, staffed = false, multiplier = 1) {
  let s = createInitialState(7)
  const clientId = s.opportunities[0]!.clientId
  s = applyCommand(s, { type:'setRiNegotiation', clientId, commandId:'stance', stance })
  if (staffed) s = team(s,clientId)
  s.company.marketMultiplier = multiplier
  s.opportunities[0]!.difficulty = 0
  const p = propose(s,s.clients.find(c => c.id === clientId)!)
  const task = enqueue(s,'RI','negotiation',clientId,1,0,20,1,p.id)
  requestPlacement(s,p,task)
  task.placementId = p.placementId
  completeRI(s,task,() => roll)
  expect(s.ledger).toHaveLength(0)
  return { ...s.placements[0]!, reputation:s.company.reputation }
}

test('capacity, market pressure, pricing, reputation and negotiated brokerage vary independently', () => {
  const push = negotiate('capacity_push',0.25)
  const failed = negotiate('aggressive_terms',0.25)
  expect(push.status).toBe('confirmed')
  expect(failed.status).toBe('failed')
  expect(failed.reputation).toBeLessThan(push.reputation)
  expect(negotiate('capacity_push',0.25,false,1.3).status).toBe('failed')
  expect(negotiate('aggressive_terms',0).cededPremium).toBeLessThan(push.cededPremium)
  expect(negotiate('conservative_panel',0,true).brokerageBps).toBeGreaterThan(negotiate('conservative_panel',0).brokerageBps)
})
