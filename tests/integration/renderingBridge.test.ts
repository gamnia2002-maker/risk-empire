import { assignFloor, expandFloor } from '../../src/engine/progression/floors'
import { weeklyLight } from '../../src/renderer/daylight'
import { expect, it } from 'vitest'
import { createInitialState } from '../../src/engine/simulation'
import { OfficeController } from '../../src/renderer/controller'
import { key } from '../../src/renderer/isometric'

it('renders all employees and reroutes independently of the simulation', () => {
  const s = createInitialState(17)
  const c = new OfficeController()
  c.syncState(s)
  expect(c.actors).toHaveLength(4)
  s.office.expanded = true
  s.employees = Array.from({ length: 16 }, (_, i) => ({
    ...s.employees[i % 4]!,
    id: 'S' + i,
    seatId: 'seat-' + (i + 1),
  }))
  s.office.floors[0].seatIds = s.employees.map((e) => e.seatId)
  s.employees[0]!.forcedRestDay = s.gameDay
  s.equipment.push({
    type: 'dualMonitor',
    slotId: 'desk-2',
    employeeId: 'S0',
    floorId: 1,
    purchasedDay: 0,
    id: 'test',
  })
  const original = structuredClone(s)
  c.syncState(s)
  expect(c.actors.map((a) => a.seatId)).toEqual(s.office.floors[0].seatIds)
  expect(c.actors[0]?.upgrade).toBe('dualMonitor')
  expect(c.actors[0]?.pose).toBe('walking')
  for (let i = 0; i < 80; i++) {
    if (i === 5) c.syncState(s)
    c.advance(0.1)
    expect(c.actors.every((a) => c.grid.walkable({ x: Math.round(a.x), y: Math.round(a.y) }))).toBe(true)
  }
  expect(c.actors[0]?.pose).toBe('coffee')
  expect(s).toEqual(original)
  c.syncState({ ...s, settings: { ...s.settings, reducedMotion: true } })
  expect(new Set(c.actors.map(key)).size).toBe(16)
  expect(c.actors.every((a) => !a.route.length)).toBe(true)
  c.syncState({ ...s, employees: [] })
  expect(c.actors).toEqual([])
})

it('tracks task changes, reduced motion and pause without writing task progress', () => {
  const s = createInitialState(3)
  const c = new OfficeController()
  s.tasks.push({
    department: 'CE',
    type: 'acquisition',
    status: 'inProgress',
    id: 't',
    caseId: 'c',
    clientId: 'C001',
    policyId: null,
    placementId: null,
    priority: 1,
    createdDay: 0,
    sequence: 1,
    dueDay: 2,
    complexity: 1,
    requiredWU: 20,
    completedWU: 4,
    contributions: [],
    assignedEmployeeIds: ['S001'],
    qualityModifier: 0,
    successModifier: 0,
  })
  c.syncState(s)
  expect(c.actors[0]?.pose).toBe('phone')
  s.employees[0]!.fatigue = 60
  c.syncState(s)
  expect(c.actors[0]?.pose).toBe('overtime')
  s.employees[0]!.fatigue = 0
  s.tasks[0]!.type = 'interview'
  c.syncState(s)
  c.advance(0.1)
  const x = c.actors[0]!.x
  c.syncState({ ...s, speed: 0 })
  c.advance(0.1)
  expect(c.actors[0]?.x).toBe(x)
  s.settings.reducedMotion = true
  const original = structuredClone(s)
  c.syncState(s)
  expect(c.actors[0]?.pose).toBe('meeting')
  expect(s).toEqual(original)
})

it('同仁會沿走道到會議桌交流，散會後回到座位', () => {
  const c = new OfficeController()
  c.syncState(createInitialState(1))
  for (let frame = 0; frame < 360; frame++) {
    c.advance(0.1)
    for (const a of c.actors) {
      expect(c.grid.walkable({ x: Math.round(a.x), y: Math.round(a.y) })).toBe(true)
    }
    if (frame === 250) expect(c.actors.filter((a) => a.pose === 'meeting')).toHaveLength(2)
  }
  for (const a of c.actors.slice(0, 2)) expect(key(a)).toBe(key(a.home))
})

it('每週依序切換清晨、午後與夜間', () => {
  expect([0, 2, 5, 7].map(weeklyLight)).toEqual(['morning', 'afternoon', 'night', 'morning'])
})

it('同仁跨樓層調派後，只在新樓層的指定座位顯示', () => {
  const game = createInitialState(5)
  const controller = new OfficeController()
  expandFloor(game, 2)
  assignFloor(game, 'S001', 2)
  controller.syncState(game, 1)
  expect(controller.actors.map((a) => a.id)).not.toContain('S001')
  controller.syncState(game, 2)
  expect(controller.actors).toMatchObject([{ id: 'S001', seatId: 'seat-9' }])
  assignFloor(game, 'S001', 1)
  controller.syncState(game, 2)
  expect(controller.actors).toHaveLength(0)
})

it('keeps only a desk marker through leave, sickness and rest, then removes it on departure', () => {
  const s = createInitialState(17)
  const employee = s.employees[0]!
  const c = new OfficeController()
  c.syncState(s)
  const home = c.actors[0]!.home
  for (const status of ['on_leave', 'sick_leave', 'forced_rest'] as const) {
    employee.attendanceStatus = status
    c.syncState(s)
    expect(c.actors.some(a => a.id === employee.id)).toBe(false)
    expect(c.away).toEqual([{ ...home, id: employee.id }])
  }
  employee.employmentStatus = 'resigned'
  c.syncState(s)
  expect(c.away).toEqual([])
  expect(c.actors).toHaveLength(3)
})
