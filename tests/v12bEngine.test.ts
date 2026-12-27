import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { expect, test, vi } from 'vitest'
import { ACCESSORIES, APPEARANCE_COUNTS, COLORWAYS, EYEWEAR, getEmployeeAppearance,
  HAIR_COLORS, HAIRSTYLES, OUTFITS, SKIN_TONES } from '../src/data/appearance'
import { INTERACTION_CATEGORIES, INTERACTION_LINES } from '../src/data/interactions'
import { ranks } from '../src/data/career'
import { applyCommand, createInitialState } from '../src/engine/simulation'
import { getFloorSeatTiles, validatePlacement } from '../src/engine/office/placement'
import { recordMilestone } from '../src/engine/employees/milestones'
import { repayArrears } from '../src/engine/economy/survival'
import type { Employee } from '../src/engine/types'
import { createOfficeGrid } from '../src/renderer/officeGrid'
import { openDatabase } from '../src/persistence/database'
import { createSaveManager } from '../src/persistence/saveManager'
import { migrate } from '../src/persistence/migrations'
import { validateSave } from '../src/persistence/validation'

function furnished() {
  const bar = applyCommand(createInitialState(13), { type: 'buyEquipment', floorId: 1, commandId: 'bar',
    installation: { type: 'coffeeBar', slotId: 'coffee-2' } })
  return applyCommand(bar, { type: 'buyDecor', floor: 1, commandId: 'sofa', decorId: 'sofa' })
}

test('seat and interaction geometry matches each rendered floor', () => {
  for (const [floor, count] of [[1,8],[2,8],[3,16],[4,28]] as const) {
    const grid = createOfficeGrid(count > 8, floor, Array.from({ length: count }, (_, i) => String(i)))
    expect(getFloorSeatTiles(count > 8, floor, count)).toEqual(grid.seats.map(({ x,y,interaction }) => ({ x,y,interaction })))
  }
})

test('bounds, locked floors, entrance, seats and occupied tiles return distinct errors', () => {
  const s = furnished()
  for (const [x,y,code] of [[-1,0,'OUT_OF_BOUNDS'], [1,1.5,'OUT_OF_BOUNDS'], [13,0,'OUT_OF_BOUNDS'],
    [6,12,'ENTRANCE_BLOCKED'], [6,11,'ENTRANCE_BLOCKED'], [2,3,'SEAT_BLOCKED'], [0,6,'TILE_OCCUPIED'],
    [2,2,'DISCONNECTS_OFFICE']] as const)
    expect(validatePlacement(s, { floor: 1, x, y })).toEqual({ ok: false, code })
  expect(validatePlacement(s, { floor: 2, x: 1, y: 1 })).toEqual({ ok: false, code: 'FLOOR_LOCKED' })
})

test('closing the last approach to a desk fails even when its interaction tile is empty', () => {
  let s = furnished()
  const [a,b] = s.office.placedItems
  s = applyCommand(s, { type: 'moveOfficeItem', itemId: a!.id, commandId: 'left', floor: 1, x: 1, y: 2 })
  s = applyCommand(s, { type: 'placeOfficeItem', item: { ...b!, x: 3, y: 2 }, commandId: 'right' })
  s = applyCommand(s, { type: 'buyDecor', floor: 1, decorId: 'lamp', commandId: 'lamp' })
  const item = s.office.placedItems[2]!
  expect(() => applyCommand(s, { type: 'moveOfficeItem', itemId: item.id, commandId: 'close',
    floor: 1, x: 2, y: 1 })).toThrow('DISCONNECTS_OFFICE')
  expect(item).toMatchObject({ x: 7, y: 0 })
})

test('move and rotate while paused or running, then sell exactly once', () => {
  let s = furnished()
  const itemId = s.office.placedItems[0]!.id
  s = applyCommand(s, { type: 'EXPAND_FLOOR', floor: 2, commandId: 'expand' })
  s = applyCommand(s, { type: 'togglePause', commandId: 'pause' })
  s = applyCommand(s, { type: 'moveOfficeItem', itemId, floor: 2, x: 0, y: 0, commandId: 'move' })
  for (const rotation of [90,180,270,0] as const) {
    s = applyCommand(s, { type: 'rotateOfficeItem', itemId, rotation, commandId: 'r' + rotation })
    expect(s.office.placedItems[0]).toMatchObject({ floor: 2, x: 0, y: 0, rotation })
  }
  s = applyCommand(s, { type: 'togglePause', commandId: 'resume' })
  s = applyCommand(s, { type: 'rotateOfficeItem', itemId, commandId: 'turn' })
  expect(s.office.placedItems[0]!.rotation).toBe(90)
  const sale = { type: 'sellEquipment', equipmentId: 'bar', commandId: 'sale' } as const
  s = applyCommand(s, sale)
  expect(s.office.placedItems.map(i => i.kind)).toEqual(['decor'])
  expect(() => applyCommand(s, { ...sale, commandId: 'again' })).toThrow()
  expect(() => applyCommand(s, { type: 'rotateOfficeItem', itemId, commandId: 'missing' })).toThrow('ITEM_NOT_FOUND')
})

function legacy(schemaVersion: number) {
  const s = applyCommand(furnished(), { type: 'fireEmployee', employeeId: 'S003', commandId: 'exit' })
  const { placedItems, ...office } = s.office
  const staff = ({ careerMilestones, ...e }: Employee) => e
  return { ...s, schemaVersion, office, saveId: 'test', revision: 2, gameVersion: '1.2A',
    employees: s.employees.map(staff), resignedEmployees: s.resignedEmployees.map(staff) }
}

test.each([0,1,2,3,4,5,6])('v%i preserves purchases and history and initializes both staff lists', version => {
  const raw = legacy(version)
  const before = structuredClone(raw)
  const save = validateSave(raw)
  expect(raw).toEqual(before)
  expect(save.schemaVersion).toBe(7)
  for (const key of ['ledger','equipment','rngState','revision','clients'] as const) expect(save[key]).toEqual(raw[key])
  expect(save.office.decor).toEqual(raw.office.decor)
  expect(save.office.placedItems).toHaveLength(2)
  expect(save.office.placedItems[0]).toMatchObject({ refId: 'bar', x: 0, y: 6 })
  for (const item of save.office.placedItems)
    expect(validatePlacement(save, { ...item, ignoreItemId: item.id })).toEqual({ ok: true })
  for (const e of [...save.employees, ...save.resignedEmployees])
    expect(e.careerMilestones).toEqual([{ day: e.hiredDay, kind: 'hired' }])
  expect(validateSave(save)).toEqual(save)
})

test.each([false,true])('v6 backup and current save change atomically, corrupt = %s', async corrupt => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const factory = new IDBFactory()
  const db = openDatabase(factory)
  const raw = legacy(6)
  raw.company.hiringFreeze = true
  if (corrupt) raw.company.cash++
  await db.transact('test', slot => Object.assign(slot, { current: raw, v5Backup: 'prior' }))
  const manager = createSaveManager('test', db)
  try {
    if (corrupt) {
      await expect(manager.load()).rejects.toThrow(/migration failed/)
      await expect(manager.save(createInitialState(1))).rejects.toThrow(/migration failed/)
    } else {
      const state = await manager.load()
      expect(state!.company).toEqual(raw.company)
      await manager.save(state!)
    }
    const stored = await openDatabase(factory).transact('test', slot => slot)
    expect(stored.v5Backup).toBe('prior')
    expect(stored.v6Backup).toEqual(corrupt ? undefined : raw)
    if (corrupt) expect(stored.current).toEqual(raw)
    else expect(stored.current?.schemaVersion).toBe(7)
  } finally {
    await manager.close()
    vi.unstubAllGlobals()
  }
})

test('direct migration rejects malformed and unsupported saves without changing the source', () => {
  for (const bad of [{ ...legacy(6), employees: null }, { ...legacy(6), revision: -1 }, legacy(8)]) {
    const before = structuredClone(bad)
    expect(() => migrate(bad)).toThrow(/schema/)
    expect(bad).toEqual(before)
  }
})

test('v7 rejects invalid coordinates, missing inventory and malformed career history', () => {
  const s = validateSave(legacy(6))
  const item = s.office.placedItems[0]!
  Object.assign(item, { x: 6, y: 11 })
  expect(() => validateSave(s)).toThrow('ENTRANCE_BLOCKED')
  s.office.placedItems.pop()
  expect(() => validateSave(s)).toThrow('Missing office item')
  s.employees[0]!.careerMilestones[0]!.day = -1
  expect(() => validateSave(s)).toThrow('Invalid save schema')
})

test('seeded appearance spans all seven palettes', () => {
  const specs = [HAIRSTYLES, HAIR_COLORS, SKIN_TONES, OUTFITS, COLORWAYS, EYEWEAR, ACCESSORIES]
  expect(specs.map(a => a.length)).toEqual([16,8,8,8,16,6,8])
  expect(Object.values(APPEARANCE_COUNTS)).toEqual(specs.map(a => a.length))
  const people = Array.from({ length: 200 }, (_, i) => getEmployeeAppearance('person-' + i, 123))
  expect(getEmployeeAppearance('person-0', 123)).toEqual(people[0])
  expect(getEmployeeAppearance('person-0', 124)).not.toEqual(people[0])
  expect(new Set(people.map(p => JSON.stringify(p))).size).toBeGreaterThan(190)
  specs.forEach((a, i) => expect(new Set(people.map(p => Object.values(p)[i]))).toEqual(new Set(a.keys())))
})

test('each interaction category has six or more distinct bilingual lines', () => {
  expect(new Set(INTERACTION_CATEGORIES).size).toBe(8)
  expect(new Set(INTERACTION_LINES.map(l => l.id)).size).toBe(INTERACTION_LINES.length)
  for (const category of INTERACTION_CATEGORIES)
    expect(new Set(INTERACTION_LINES.filter(l => l.category === category).map(l => l.zh)).size).toBeGreaterThanOrEqual(6)
  // Reviewed against ICU Simplified-Traditional. New characters require the same check.
  const traditional = new Set(
    '一下不主了五人今付件份休位何你來保個們倫停像價先入全兩公再冰出別利到剛加務午去參又受句吃吧含哪問喜單' +
    '嗎回在地址報場多天失奶好子完客寄寫對小就尾層工差已市帳帶幫年度座廠張很後得快怎恭息想意慢懂成我戶把抓' +
    '投持接提換損收放敦數新方早明時晚更最會有末杯柑核案條梨業橘次款歡水消清準災照煩燕營片版班現理產用由申' +
    '留發的看知確票空第等箱簽紀經縮續耶聽能自茶著裡複要見試話認說誰談請證議豆負買費賠走起跑跟車迎這通遇運' +
    '過還邊那都酥重錄錯開間附限陪險雨電頁順預額願顧風餐香高鳳麥麻麼點',
  )
  for (const { zh, en } of INTERACTION_LINES) {
    expect(zh).toMatch(/\p{Script=Han}/u)
    expect(zh).not.toContain('\u2014')
    for (const ch of zh.match(/\p{Script=Han}/gu)!) expect(traditional.has(ch)).toBe(true)
    expect(en).toMatch(/^[\x20-\x7e’]+$/)
  }
})

test('hire, promotion, appointment and crisis recovery retain the newest 20 milestones', () => {
  let s = createInitialState(18)
  const employeeId = s.candidates[0]!.id
  s = applyCommand(s, { type: 'hireEmployee', candidateId: employeeId, department: 'CE', commandId: 'hire' })
  s.employees.at(-1)!.experience = 1100
  for (const rank of ranks.slice(1))
    s = applyCommand(s, { type: 'PROMOTE_EMPLOYEE', employeeId, commandId: rank.id })
  s = applyCommand(s, { type: 'appointHead', employeeId, department: 'CE', commandId: 'head' })
  const e = s.employees.at(-1)!
  Object.assign(e, { owedArrears: 100, enduredArrears: true })
  repayArrears(s)
  repayArrears(s)
  expect(e.careerMilestones.map(m => m.kind)).toEqual(['hired', ...ranks.slice(1).map(() => 'promoted'),
    'appointed_leader', 'survived_crisis'])
  for (let day = 1; day <= 25; day++) recordMilestone(e, day, 'major_claim')
  expect(e.careerMilestones.map(m => m.day)).toEqual(Array.from({ length: 20 }, (_, i) => i + 6))
})
