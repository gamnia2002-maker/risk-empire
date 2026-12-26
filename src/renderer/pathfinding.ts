import { distance, key, type Point } from './isometric'
import type { OfficeGrid } from './officeGrid'

interface Node extends Point {
  cost: number
  previous?: Node
}

// Include the origin. If the goal is unreachable, stop on its closest reachable tile.
export function findPath(grid: Pick<OfficeGrid, 'walkable'>, start: Point, goal: Point): Point[] {
  if (!grid.walkable(start)) return []
  let best: Node = { ...start, cost: 0 }
  const open = [best]
  const costs = new Map([[key(start), 0]])
  const score = (n: Node) => n.cost + distance(n, goal)
  while (open.length) {
    open.sort((a, b) => score(a) - score(b))
    const n = open.shift()!
    if (distance(n, goal) < distance(best, goal)) best = n
    if (!distance(n, goal)) break
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const) {
      const next = { x: n.x + dx, y: n.y + dy, previous: n, cost: n.cost + 1 }
      if (!grid.walkable(next) || next.cost >= (costs.get(key(next)) ?? Infinity)) continue
      costs.set(key(next), next.cost)
      open.push(next)
    }
  }
  const path: Point[] = []
  for (let n: Node | undefined = best; n; n = n.previous) path.push({ x: n.x, y: n.y })
  return path.reverse()
}
