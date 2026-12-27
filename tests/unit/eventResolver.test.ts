import { expect, test } from 'vitest'
import { events } from '../../src/data/events'
import { applyCommand, createInitialState, stepDay } from '../../src/engine/simulation'
import { triggerEvent, evaluateEvents } from '../../src/engine/events/eventEngine'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { scheduleRenewal } from '../../src/engine/clients/renewal'
import { assertInvariants } from '../../src/engine/invariants'
import { validateSave } from '../../src/persistence/validation'
import type { EventOptionId, EventTemplateId, Task } from '../../src/engine/types'

function scenario(id: EventTemplateId) {
  const s = createInitialState(31)
  const c = s.clients[0]!
  const p = s.policies[0]!
  const e = s.employees[0]!
  const day = s.gameDay = 5
  if (id === 'firefighter_burnout_complaint') e.delegationPressure = 80
  if (id === 'resigned_client_reassignment') { c.primaryOwnerId = null; c.handoverStatus = 'needsOwner' }
  if (id === 'E37') { e.rank = 'senior_specialist'; e.experience = 260 }
  if (id === 'E38') e.morale = 40
  if (id === 'E39') { e.rank = 'department_head'; e.experience = 1050; e.isDepartmentHead = true }
  if (id === 'E40') s.gameDay = 345
  if (id === 'E41') return applyCommand(s, { type:'EXPAND_FLOOR', floor:2, commandId:'expand' })
  if (id === 'E42') {
    let full = s
    for (const c of s.candidates.slice(0,4))
      full = applyCommand(full, { type:'hireEmployee', candidateId:c.id, department:'RI', commandId:c.id })
    return full
  }
  if (id === 'E32') c.size = 'large'
  const setup = { E25:'E15', E26:'E14', E27:'E16', E28:'E15', E29:'E18', E30:'E10',
    E31:'E21', E32:'E06', E34:'E11', E35:'E05', E36:'E06' } satisfies Partial<Record<EventTemplateId, EventTemplateId>>
  if (id === 'E33') enqueue(s, 'Operation', 'policyCheck', c.id, 1, day, 15, 1, p.id)
  id = (setup as Partial<Record<EventTemplateId, EventTemplateId>>)[id] ?? id
  if (id <= 'E04') {
    const o = s.opportunities[Number(id.slice(1)) - 1]!
    enqueue(s, 'CE', 'acquisition', o.clientId, 2, day, 45).caseId = o.id
  } else if (id === 'E05') {
    const o = s.opportunities[0]!
    enqueue(s, 'CE', 'proposal', o.clientId, 2, day, 45).caseId = o.id
  } else if (id === 'E06' || id === 'E07') scheduleRenewal(s, c, p)
  else if (id === 'E08') {
    enqueue(s, 'CE', 'maintenance', c.id, 3, day, day)
    enqueue(s, 'CE', 'maintenance', 'C002', 3, day, day + 1)
  } else if (id === 'E09') c.trust = 85
  else if (['E10','E11','E13','E19','E21'].includes(id)) {
    p.placementId = 'ri'
    s.placements.push({ id: 'ri', policyId: p.id, term: 1, kind: 'facultative', mandateId: 'mandate',
      incomeEligible: true, cededPremium: 900000, brokerageBps: 500, status: 'confirmed', operationConfirmed: true })
    const t = id === 'E21' ? enqueue(s, 'CE', 'confirmation', c.id, 1, day, 15, 1, p.id) :
      enqueue(s, 'RI', 'riskReview', c.id, 2, day, 15, 1, p.id)
    t.placementId = t.caseId = 'ri'
    if (id === 'E21') {
      t.completedWU = t.requiredWU
      t.contributions.push({ employeeId: e.id, wu: t.completedWU, quality: 70 })
      Object.assign(t, { status: 'completed', closedDay: day })
    }
  } else if (id >= 'E14' && id <= 'E18' || id === 'E20') {
    const index = id === 'E16' ? 2 : id === 'E17' ? 1 : 0
    const t = enqueue(s, 'Claim', id <= 'E16' ? 'majorClaim' : 'ordinaryClaim',
      s.clients[index]!.id, 0, day, day, 1, s.policies[index]!.id)
    t.caseId = t.id
  } else if (id === 'E22') e.fatigue = 70
  else if (id === 'E23') enqueue(s, 'Operation', 'correction', c.id, 1, day, 15, 1, p.id)
  else if (id === 'E24') { e.trait = 'T10'; e.traits = ['T10'] }
  return s
}

const ids = Object.keys(events) as EventTemplateId[]
test('catalog contains exactly 44 events and 96 options', () => {
  expect(ids).toHaveLength(44)
  expect(ids.flatMap(id => Object.keys(events[id].options))).toHaveLength(96)
})
for (const id of ids) for (const optionId of Object.keys(events[id].options) as EventOptionId[]) {
  test(id + ' ' + optionId + ' resolves once, replays and saves', () => {
    const s = scenario(id)
    const event = triggerEvent(s, id)!
    expect(event.templateId).toBe(id)
    const cmd = { type: 'resolveEvent', commandId: 'choice', eventInstanceId: event.eventInstanceId, optionId } as const
    const result = applyCommand(s, cmd)
    expect(result).toEqual(applyCommand(JSON.parse(JSON.stringify(s)), cmd))
    expect(applyCommand(result, cmd)).toBe(result)
    expect(() => applyCommand(result, { ...cmd, commandId: 'retry' })).toThrow()
    expect(result.events.pending).toHaveLength(0)
    expect(result.events.history[0]?.selectedOptionId).toBe(optionId)
    const effects = result.events.history[0]!.resolvedEffects
    for (const [code, min, max = min] of events[id].options[optionId]!.effects)
      expect(effects.some(x => x.code === code && x.delta >= min && x.delta <= max)).toBe(true)
    expect(result.company.cash - s.company.cash).toBe(effects.find(x => x.code === 'CASH')?.delta ?? 0)
    if (event.major) expect(result.tasks.filter(x => x.department === 'Claim')).toHaveLength(1)
    if (id === 'E05' && optionId === 'A') {
      expect(result.receivables).toHaveLength(0)
      expect(result.tasks.at(-1)?.agreedFee).toBeGreaterThanOrEqual(60000)
    }
    if (id === 'E06' && optionId === 'A') {
      expect(result.tasks[0]?.revenueBps).toBe(9000)
      expect(result.policies).toEqual(s.policies)
    }
    assertInvariants(result)
    validateSave({ ...result, schemaVersion: 6, gameVersion: '0.5.0', saveId: 'events', revision: 1 })
  })
}

test('major claims bypass cooldown and drain the priority queue before resuming', () => {
  let s = scenario('E14')
  s.speed = 3
  const changes: Task[] = [...s.tasks]
  for (let i = 0; i < 3; i++) {
    const t = enqueue(s, 'Claim', 'majorClaim', 'C001', 0, 5, 65)
    t.caseId = t.id
    changes.push(t)
  }
  evaluateEvents(s, changes, () => 0.8)
  expect(s.events.pending).toHaveLength(3)
  expect(s.events.priorityQueue).toHaveLength(1)
  expect(stepDay(s)).toBe(s)
  while (s.events.pending.length) {
    expect(s.speed).toBe(0)
    const eventInstanceId = s.events.pending[0]!.eventInstanceId
    s = applyCommand(s, { type: 'resolveEvent', commandId: eventInstanceId, eventInstanceId, optionId: 'C' })
  }
  expect(s.speed).toBe(3)
  expect(s.events.history).toHaveLength(4)
  expect(triggerEvent(s, 'E14')).toBeUndefined()
})

test('ordinary cooldown and invalid decisions', () => {
  let s = scenario('E12')
  const eventInstanceId = triggerEvent(s, 'E12')!.eventInstanceId
  const command = { type: 'resolveEvent', commandId: 'a', eventInstanceId } as const
  expect(() => applyCommand(s, { ...command, optionId: 'C' })).toThrow()
  s = applyCommand(s, { ...command, optionId: 'B' })
  s.gameDay += 29
  expect(triggerEvent(s, 'E12')).toBeUndefined()
  s.gameDay++
  expect(triggerEvent(s, 'E12')).toBeDefined()
})
