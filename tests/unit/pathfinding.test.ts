import { expect, it } from 'vitest'
import { distance } from '../../src/renderer/isometric'
import { breakSpots, coffee, createOfficeGrid, meeting, meetingSpots } from '../../src/renderer/officeGrid'
import { findPath } from '../../src/renderer/pathfinding'

it.each([false, true])('connects desks, lounge and meeting corner, expanded=%s', (expanded) => {
  const grid = createOfficeGrid(expanded)
  const points = [...grid.seats.map((s) => s.interaction), ...breakSpots, ...meetingSpots]
  points.forEach((start, i) => {
    const goal = points[(i + 1) % points.length]!
    const route = findPath(grid, start, goal)
    expect(route).toEqual(findPath(grid, start, goal))
    expect(route[0]).toEqual(start)
    expect(route.at(-1)).toEqual(goal)
    expect(route.every((p, j) => grid.walkable(p) && (!j || distance(route[j - 1]!, p) === 1))).toBe(true)
  })
})

it('stops safely on blocked or unreachable goals', () => {
  const grid = createOfficeGrid(true)
  const desk = grid.seats[0]!
  const route = findPath(grid, coffee, desk)
  expect(distance(route.at(-1)!, desk)).toBe(1)
  expect(route.every(grid.walkable)).toBe(true)
  expect(findPath(grid, desk, meeting)).toEqual([])
  expect(findPath({ walkable: (p) => distance(p, coffee) === 0 }, coffee, meeting)).toEqual([coffee])
})
