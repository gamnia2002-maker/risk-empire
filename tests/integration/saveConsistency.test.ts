import { expect, test } from 'vitest'
import { createInitialState, stepDay, applyCommand } from '../../src/engine/simulation'
import { memoryDatabase } from '../../src/persistence/database'
import { createSaveManager } from '../../src/persistence/saveManager'
import legacy from '../fixtures/v0.json'

function run(n: number, state = createInitialState(0)) {
  for (let i = 0; i < n; i++) {
    if (state.gameDay === 5) state = applyCommand(state, { type:'buyEquipment', commandId:'pc', floorId:1,
      installation:{ type:'dualMonitor', employeeId:'S004', slotId:'desk-1' } })
    state = stepDay(state)
  }
  return state
}

test('same seed and commands, including resume across a monthly boundary', async () => {
  const m = createSaveManager('a',memoryDatabase())
  const expected = run(90)
  expect(run(90)).toEqual(expected)
  await m.save(run(45))
  expect(run(45,(await m.load())!)).toEqual(expected)
  await m.close()
})

test('schema, references, ledger and version failures leave the previous revision intact', async () => {
  const m = createSaveManager('a',memoryDatabase())
  const p = await m.save(run(31))
  const json = await m.exportJson()
  for (const bad of [{ ...legacy,revision:-1 }, { ...p,schemaVersion:3 }, { ...p,rngState:-1 }, { ...p,tasks: [{}] },
    { ...p,employees:[...p.employees,p.employees[0]] }, { ...p,clients:[] }, { ...p,ledger:[] },
    { ...p,company:{...p.company,cash:10} }, { ...p,settings:null }]) {
    await expect(m.importJson(JSON.stringify(bad))).rejects.toThrow()
  }
  await expect(m.importJson('{')).rejects.toThrow()
  expect(await m.exportJson()).toEqual(json)
  expect((await m.importJson(json)).revision).toBe(2)
  await m.close()
})

test('single writer, expired lease takeover, stale write rejection, backup recovery', async () => {
  let time = 0
  const db = memoryDatabase()
  const options = { now: () => time, locks: null }
  const a = createSaveManager('a',db,options)
  const b = createSaveManager('a',db,options)
  const results = await Promise.allSettled([a.load(),b.load()])
  expect(results.map(r => r.status)).toEqual(['fulfilled','rejected'])
  await Promise.all([1,2,3,4].map(n => a.save(run(n))))
  time += 16000
  expect((await b.load())?.gameDay).toBe(4)
  await expect(a.save(run(5))).rejects.toThrow()
  await db.transact('a',slot => {
    expect(slot.backups).toHaveLength(3)
    slot.current!.company.cash++
  })
  expect((await b.load())?.gameDay).toBe(3)
  await a.close()
  await b.close()
})

test('overdue renewal waits for operations and survives reassignment', async () => {
  const manager = createSaveManager('late',memoryDatabase())
  let s = applyCommand(createInitialState(10), { type:'assignEmployeeDepartment',
    commandId:'move', employeeId:'S004', department:'RI' })
  s = run(22,s)
  expect(s.receivables).toHaveLength(0)
  s = applyCommand(s, { type:'assignEmployeeDepartment', commandId:'back', employeeId:'S004', department:'Operation' })
  await manager.save(s)
  const resumed = run(12,(await manager.load())!)
  expect(resumed).toEqual(run(12,s))
  await manager.save(resumed)
  await manager.close()
})

test('monthly snapshots remain loadable through a year or bankruptcy', async () => {
  const manager = createSaveManager('year',memoryDatabase())
  let s = createInitialState(1)
  for (let month = 1; month <= 12; month++) {
    s = run(30,s)
    await manager.save(s)
    expect((await manager.load())?.gameDay).toBe(month * 30)
    if (s.company.status === 'bankrupt') {
      expect(stepDay(s)).toBe(s)
      break
    }
  }
  await manager.close()
})

test('metadata-only v0 and v1 in-progress slots migrate before loading or exporting', async () => {
  const db = memoryDatabase()
  const m = createSaveManager('legacy',db)
  const initial = await m.importJson(JSON.stringify(legacy))
  expect(initial.schemaVersion).toBe(2)
  expect(await m.load()).toEqual(createInitialState(1))
  await m.close()
  const state = run(31)
  const v1 = { ...state, schemaVersion:1, gameVersion:'0.1.0', saveId:'prior', revision:7,
    employees:state.employees.map(({ specialty, specialtyProficiency, ...e }) => e),
    candidates:state.candidates.map(({ specialty, specialtyProficiency, ...e }) => e),
    clients:state.clients.map(({ taskForce, renewalStrategy, riNegotiation, ...c }) => c) }
  await db.transact('prior', slot => { Object.assign(slot, { current:v1 }) })
  const prior = createSaveManager('prior',db)
  expect(await prior.load()).toEqual(state)
  expect(JSON.parse(await prior.exportJson())).toMatchObject({ schemaVersion:2, revision:7 })
  const imported = await prior.importJson(JSON.stringify(v1))
  expect(imported.revision).toBe(8)
  expect(await prior.load()).toEqual(state)
  await prior.close()
})

test('brokerage instructions round-trip and malformed teams or proficiency are rejected', async () => {
  const m = createSaveManager('team',memoryDatabase())
  let s = applyCommand(createInitialState(42), { type:'assignTaskForce', commandId:'team',
    clientId:'C001', employeeIds:['S001','S003'] })
  s = applyCommand(s, { type:'setRenewalStrategy', commandId:'renew', clientId:'C001', strategy:'defend_price' })
  s = applyCommand(s, { type:'setRiNegotiation', commandId:'market', clientId:s.opportunities[0]!.clientId,
    stance:'capacity_push' })
  const saved = await m.save(s)
  expect(await m.load()).toEqual(s)
  for (const patch of [{ specialty:'policy_audit' }, { specialtyProficiency:1.4 }, { specialty:undefined }]) {
    const invalid = structuredClone(saved)
    Object.assign(invalid.employees[0]!,patch)
    await expect(m.importJson(JSON.stringify(invalid))).rejects.toThrow()
  }
  saved.clients[0]!.taskForce = ['S001','unknown']
  await expect(m.importJson(JSON.stringify(saved))).rejects.toThrow()
  expect(await m.load()).toEqual(s)
  await m.close()
})
