import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, expect, test, vi } from 'vitest'
import { createInitialState, applyCommand } from '../../src/engine/simulation'
import { payMonthly } from '../../src/engine/economy/payroll'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { migrateAttributes } from '../../src/persistence/migrations'
import { validateSave } from '../../src/persistence/validation'
import { createSaveManager } from '../../src/persistence/saveManager'
import { openDatabase } from '../../src/persistence/database'
import type { Candidate } from '../../src/engine/types'

const attributes = { BD: 90, INS: 80, NEG: 70, ANA: 60, REL: 50, OPS: 40, TEAM: 30, LEAD: 20 }
function legacy(schemaVersion: number) {
  const s = applyCommand(createInitialState(42), { type: 'fireEmployee', employeeId: 'S003', commandId: 'leave' })
  s.gameDay = 30
  payMonthly(s, 30)
  s.clients[0]!.backupOwnerId = 'S002'
  const task = enqueue(s, 'CE', 'maintenance', 'C001', 1, 30, 31)
  task.delegateId = 'S002'
  task.delegationK = 0.95
  s.achievements.push({ id: 'first_hitech', unlockedDay: 1, unlockedMonth: 1 })
  function person(e: Candidate) {
    const { traits, ...rest } = e
    return { ...rest, name: '林志遠', attributes }
  }
  const { ceoName, crisisStage, negativeCashDays, everHadArrears, hiringFreeze, lastSalaryCutDay, ...company } = s.company
  const staff = ({ baseSalary, arrearsSinceDay, arrearsDays, owedArrears, enduredArrears, ...e }: typeof s.employees[number]) =>
    person(e)
  return { ...s, company, schemaVersion, gameVersion: '1.1.0', saveId: 'legacy', revision: 9,
    employees: s.employees.map(staff), resignedEmployees: s.resignedEmployees.map(staff), candidates: s.candidates.map(person) }
}

afterEach(() => vi.unstubAllGlobals())

test.each([0,1,2,3,4,5])('v%i preserves financial, staffing and client history', version => {
  const raw = legacy(version)
  const old = structuredClone(raw)
  const save = validateSave(raw)
  expect(raw).toEqual(old)
  expect(save.schemaVersion).toBe(6)
  expect(save.company.cash).toBe(raw.company.cash)
  for (const key of ['ledger','clients','tasks','achievements','rngState'] as const) expect(save[key]).toEqual(raw[key])
  const people = [...save.employees, ...save.resignedEmployees, ...save.candidates]
  expect(new Set(people.map(e => e.name)).size).toBe(people.length)
  for (const e of people) {
    expect(e.name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/)
    expect(e.attributes).toEqual({ sales: 76, expertise: 72, globalMarket: 69, claims: 71, loyalty: 39, management: 32 })
    expect(e.traits).toEqual([e.trait])
  }
  expect(save.employees[0]).toMatchObject({ trait: 'T02', salary: 70000, baseSalary: 70000, hiredDay: 0 })
  expect(save.resignedEmployees[0]).toMatchObject({ trait: 'T06', resignedDay: 0 })
  expect(validateSave(save)).toEqual(save)
  expect(validateSave(raw)).toEqual(save)
  expect(validateSave({ ...raw, initialSeed: 43 }).employees[0]!.name).not.toBe(save.employees[0]!.name)
})

test('legacy values default individually and final scores saturate', () => {
  expect(migrateAttributes({ BD: null, INS: NaN, ANA: undefined, OPS: 400, NEG: -500 }))
    .toEqual({ sales: 50, expertise: 50, globalMarket: 1, claims: 1, loyalty: 50, management: 100 })
})

test('IndexedDB keeps the exact pre-upgrade payload through subsequent rotations', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const factory = new IDBFactory()
  const db = openDatabase(factory)
  const raw = legacy(5)
  await db.transact('legacy', slot => { Object.assign(slot, { current: raw }) })
  const manager = createSaveManager('legacy', db)
  try {
    const state = await manager.load()
    expect(await db.transact('legacy', slot => slot.current?.schemaVersion)).toBe(6)
    for (let i = 0; i < 5; i++) await manager.save(state!)
    expect(await openDatabase(factory).transact('legacy', slot => slot.v5Backup)).toEqual(raw)
  } finally { await manager.close() }
})

test('corrupt legacy input aborts both load and direct writes', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const db = openDatabase(new IDBFactory())
  const raw = legacy(5)
  raw.company.cash++
  await db.transact('legacy', slot => { Object.assign(slot, { current: raw }) })
  const manager = createSaveManager('legacy', db)
  try {
    await expect(manager.load()).rejects.toThrow(/migration failed/)
    await expect(manager.save(createInitialState(7))).rejects.toThrow(/migration failed/)
    const stored = await db.transact('legacy', slot => slot)
    expect(stored.current).toEqual(raw)
    expect(stored.v5Backup).toBeUndefined()
  } finally { await manager.close() }
})

test('a failed v6 write rolls back the legacy backup in the same transaction', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const db = openDatabase(new IDBFactory())
  const raw = legacy(5)
  await db.transact('legacy', slot => { Object.assign(slot, { current: raw }) })
  const { IDBObjectStore } = await import('fake-indexeddb')
  const put = IDBObjectStore.prototype.put
  const failure = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
    if (this.name === 'saves') throw new DOMException('Quota exceeded', 'QuotaExceededError')
    return put.call(this, value, key)
  })
  const manager = createSaveManager('legacy', db)
  try {
    await expect(manager.load()).rejects.toMatchObject({ name: 'QuotaExceededError' })
    const stored = await db.transact('legacy', slot => slot)
    expect(stored.current).toEqual(raw)
    expect(stored.v5Backup).toBeUndefined()
  } finally {
    failure.mockRestore()
    await manager.close()
  }
})
