import { deriveEmployeeMood } from '../engine/employees/mood'
import type { Floor } from '../data/office'
import { balance } from '../data/balance'
import { getEmployeeAppearance, type EmployeeAppearance } from '../data/appearance'
import { INTERACTION_LINES, type InteractionLine } from '../data/interactions'
import type { Department, GameState, Workstation } from '../engine/types'
import { breakSpots, createOfficeGrid, meetingSpots } from './officeGrid'
import { project, distance, type Point } from './isometric'
import { findPath } from './pathfinding'

export type Direction = 'front' | 'back' | 'left' | 'right'
export function facing(from: Point, to: Point): Direction {
  const { x, y } = project({ x: to.x - from.x, y: to.y - from.y })
  if (Math.abs(x) < Math.abs(y) || (x * y > 0 && Math.abs(x) <= 2.1 * Math.abs(y)))
    return y > 0 ? 'front' : 'back'
  return x < 0 ? 'left' : 'right'
}

export type Pose = 'idle' | 'work' | 'phone' | 'meeting' | 'coffee' | 'walking' | 'overtime'
export interface Actor extends Point {
  id: string
  seatId: string
  department: Department
  direction: Direction
  candidate: Direction
  turning: number
  mood: ReturnType<typeof deriveEmployeeMood>
  style: number
  upgrade: Workstation | undefined
  home: Point
  route: Point[]
  pose: Pose
  activity: Pose
  rest: boolean
  appearance: EmployeeAppearance
}

export class OfficeController {
  private inventory = ''
  grid = createOfficeGrid(false)
  actors: Actor[] = []
  away: (Point & { id: string })[] = []
  conversations: { speaker: string; listener: string; line: InteractionLine; until: number }[] = []
  private day = -1
  private counts = new Map<string, number>()
  private cooldown = new Map<string, number>()
  time = 0
  reduced = false
  paused = false

  syncState(state: Readonly<GameState>, floor: Floor = 1) {
    if (this.day !== state.gameDay) {
      this.day = state.gameDay
      this.counts.clear()
    }
    const ids = state.office.floors.find((f) => f.id === floor)?.seatIds ?? []
    const rebuild = this.grid.floor !== floor || this.grid.seats.length !== ids.length
    const items = state.office.placedItems.filter((i) => i.floor === floor)
    const inventory = JSON.stringify(items)
    if (rebuild || inventory !== this.inventory) {
      this.inventory = inventory
      this.grid = createOfficeGrid(ids.length > 8, floor, ids, items)
      for (const a of this.actors) a.route = a.route.slice(0, 1)
    }
    this.reduced = state.settings.reducedMotion
    this.paused = !state.speed
    const previous = new Map(this.actors.map((a) => [a.id, a]))
    this.actors = []
    this.away = []
    for (const e of state.employees) {
      const home = this.grid.seats.find((s) => s.seatId === e.seatId)?.interaction
      if (!home || e.floorId !== floor || e.employmentStatus !== 'active') continue
      if (e.attendanceStatus !== 'present') {
        this.away.push({ ...home, id: e.id })
        continue
      }
      const task = state.tasks.find((t) => t.status === 'inProgress' && t.assignedEmployeeIds.includes(e.id))
      const item = state.equipment.find((i) => 'employeeId' in i && i.employeeId === e.id)
      const old = previous.get(e.id)
      const activity = !task
        ? 'idle'
        : e.fatigue >= balance.staff.fatigueThreshold
          ? 'overtime'
          : ['marketContact', 'acquisition', 'confirmation', 'renewal'].includes(task.type)
            ? 'phone'
            : ['negotiation', 'interview', 'consulting'].includes(task.type)
              ? 'meeting'
              : 'work'
      const actor: Actor = {
        ...home,
        route: [],
        pose: 'idle',
        direction: 'left',
        candidate: 'left',
        turning: 0,
        ...(!rebuild && old?.seatId === e.seatId ? old : {}),
        id: e.id,
        appearance: getEmployeeAppearance(e.id, state.initialSeed),
        mood: deriveEmployeeMood(e, state),
        seatId: e.seatId,
        home,
        department: e.department,
        activity,
        style: Number(e.seatId.slice(5)) - 1,
        rest: e.forcedRestDay === state.gameDay || e.fatigue >= balance.staff.restThreshold,
        upgrade: item && 'employeeId' in item ? item.type : undefined,
      }
      this.actors.push(actor)
    }
    this.advance(0)
  }

  advance(seconds: number) {
    const dt = this.paused || this.reduced ? 0 : Math.min(seconds, 0.1)
    this.time += dt
    const idle = this.actors.filter((a) => a.activity === 'idle' && !a.rest)
    const huddle = idle.length >= 2 && this.time % 64 >= 14 && this.time % 64 < 28 ? idle.slice(0, 2) : []
    let breaks = 0,
      meetings = 0
    for (const a of this.actors) {
      const phase = (this.time + 31 + a.style * 13) % 64
      const breakTime = a.rest || (a.activity === 'idle' && phase >= 36 && phase < 48)
      const pose = huddle.includes(a) ? 'meeting' : breakTime ? 'coffee' : a.activity
      const destination =
        (pose === 'coffee' ? breakSpots[breaks++] : pose === 'meeting' ? meetingSpots[meetings++] : a.home) ??
        a.home
      const goal = this.grid.walkable(destination) ? destination : a.home
      if (this.reduced) {
        Object.assign(a, goal)
        a.route = []
      } else if (distance(a.route.at(-1) ?? a, goal)) {
        // 先走完當前路段，再依新任務重新規劃。
        const next = a.route[0]
        // A paused edit can put a new obstacle under a walker. Let them leave it once.
        const origin = next ?? a
        const grid = this.grid.walkable(origin)
          ? this.grid
          : {
              walkable: (p: Point) => !distance(p, origin) || this.grid.walkable(p),
            }
        a.route = findPath(grid, origin, goal).slice(next ? 0 : 1)
      }
      const before = { x: a.x, y: a.y }
      let remaining = dt * 2.6
      while (remaining > 0 && a.route.length) {
        const step = a.route[0]!
        const length = distance(a, step)
        if (length <= remaining) {
          Object.assign(a, step)
          a.route.shift()
          remaining -= length
        } else {
          a.x += ((step.x - a.x) * remaining) / length
          a.y += ((step.y - a.y) * remaining) / length
          break
        }
      }
      a.pose = a.route.length ? 'walking' : pose
      if (a.pose !== 'walking') {
        const target =
          pose === 'meeting'
            ? { x: 10.5, y: 1 }
            : pose === 'coffee'
              ? { x: 0, y: 5 }
              : { x: a.home.x, y: a.home.y + 1 }
        a.direction = facing(a, target)
        a.turning = 0
      } else if (distance(before, a) > 0.001) {
        const next = facing(before, a)
        if (next !== a.candidate) a.turning = 0
        a.candidate = next
        a.turning += dt
        if (a.turning >= 0.14) a.direction = next
      }
    }
    this.conversations = this.conversations.filter(
      (b) =>
        b.until > this.time &&
        this.actors.some((a) => a.id === b.speaker) &&
        this.actors.some((a) => a.id === b.listener),
    )
    if (dt && this.conversations.length < 2) this.interact()
  }

  // Cosmetic encounters never reserve a tile or consume the simulation RNG.
  private interact() {
    const available = (a: Actor) =>
      (this.counts.get(a.id) ?? 0) < 2 && (this.cooldown.get(a.id) ?? 0) <= this.time
    for (const a of this.actors) {
      if (a.pose !== 'walking' || !available(a)) continue
      const b = this.actors.find((other) => other !== a && available(other) && distance(a, other) <= 1.6)
      if (!b) continue
      for (const { id } of [a, b]) {
        this.counts.set(id, (this.counts.get(id) ?? 0) + 1)
        this.cooldown.set(id, this.time + 8)
      }
      const line = INTERACTION_LINES[Math.floor(Math.random() * INTERACTION_LINES.length)]!
      this.conversations.push({
        speaker: a.id,
        listener: b.id,
        line,
        until: this.time + 2 + Math.random() * 2,
      })
      break
    }
  }
}
