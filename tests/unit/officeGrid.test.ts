import { floorSeats } from '../../src/engine/progression/floors'
import { findPath } from '../../src/renderer/pathfinding'
import { expect, it } from 'vitest'
import { equipment } from '../../src/data/equipment'
import { createInitialState } from '../../src/engine/simulation'
import { distance, key, project, unproject } from '../../src/renderer/isometric'
import {
  breakSpots,
  createOfficeGrid,
  equipmentSlots,
  meetingSpots,
  pads,
  zones,
  zoneAt,
} from '../../src/renderer/officeGrid'

it('projects fractional positions without losing the grid coordinates', () => {
  const p = { x: 3.25, y: 4.5 }
  expect(unproject(project(p))).toEqual(p)
})

it.each([false, true])('matches 1F inventory and reserves unique footprints, expanded=%s', (expanded) => {
  const floor = createInitialState(1).office.floors[0]
  const grid = createOfficeGrid(expanded)
  expect(grid.seats.map((s) => s.seatId)).toEqual(
    expanded ? Array.from({ length: 16 }, (_, i) => 'seat-' + (i + 1)) : floor.seatIds,
  )
  expect(zones.map((z) => z.department)).toEqual(floor.departments)
  expect(Object.keys(equipmentSlots)).toEqual(Object.keys(equipment))
  expect(new Set(Object.values(equipmentSlots).map(key)).size).toBe(6)
  expect(pads.map((p) => p.slotId).sort()).toEqual(
    floor.slotIds.filter((id) => !id.startsWith('desk-')).sort(),
  )
  expect(new Set(grid.obstacles.map(key)).size).toBe(grid.obstacles.length)
  expect(grid.obstacles.some(grid.walkable)).toBe(false)
  for (const seat of grid.seats) {
    expect(zoneAt(seat)).toBeDefined()
    expect(grid.walkable(seat.interaction)).toBe(true)
    expect(distance(seat, seat.interaction)).toBe(1)
  }
  expect([...breakSpots, ...meetingSpots].every(grid.walkable)).toBe(true)
  expect(grid.walkable({ x: -1, y: 0 })).toBe(false)
})

it.each([1, 2, 3, 4] as const)('%i 樓的座位與家具各自獨立，所有座位均可通往公共空間', (floor) => {
  const ids = floorSeats(floor)
  const grid = createOfficeGrid(ids.length > 8, floor, ids)
  expect(new Set(grid.obstacles.map(key)).size).toBe(grid.obstacles.length)
  expect(grid.seats.map((s) => s.seatId)).toEqual(ids)
  const points = [...grid.seats.map((s) => s.interaction), ...breakSpots, ...meetingSpots]
  expect(new Set(points.map(key)).size).toBe(points.length)
  for (const point of points) expect(findPath(grid, point, breakSpots[0]!).at(-1)).toEqual(breakSpots[0])
})
