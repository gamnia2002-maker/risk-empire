import type { Floor } from '../data/office'
import { balance } from '../data/balance'
import { dialogues } from '../data/dialogues'
import type { Department, GameState, Workstation } from '../engine/types'
import { breakSpots, createOfficeGrid, meetingSpots } from './officeGrid'
import { distance, type Point } from './isometric'
import { findPath } from './pathfinding'

export type Pose = 'idle' | 'work' | 'phone' | 'meeting' | 'coffee' | 'walking' | 'overtime'
export interface Actor extends Point {
  id: string
  seatId: string
  department: Department
  style: number
  upgrade: Workstation | undefined
  home: Point
  route: Point[]
  pose: Pose
  activity: Pose
  rest: boolean
  bubble: string
}

export class OfficeController {
  grid = createOfficeGrid(false)
  actors: Actor[] = []
  time = 0
  reduced = false
  paused = false

  syncState(state: Readonly<GameState>, floor: Floor = 1) {
    const ids = state.office.floors.find((f) => f.id === floor)?.seatIds ?? []
    const rebuild = this.grid.floor !== floor || this.grid.seats.length !== ids.length
    if (rebuild) this.grid = createOfficeGrid(ids.length > 8, floor, ids)
    this.reduced = state.settings.reducedMotion
    this.paused = !state.speed
    const previous = new Map(this.actors.map((a) => [a.id, a]))
    this.actors = []
    for (const e of state.employees) {
      const home = this.grid.seats.find((s) => s.seatId === e.seatId)?.interaction
      if (!home || e.floorId !== floor) continue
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
        bubble: '',
        ...(!rebuild && old?.seatId === e.seatId ? old : {}),
        id: e.id,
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
      const goal =
        (pose === 'coffee' ? breakSpots[breaks++] : pose === 'meeting' ? meetingSpots[meetings++] : a.home) ??
        a.home
      if (this.reduced) {
        Object.assign(a, goal)
        a.route = []
      } else if (distance(a.route.at(-1) ?? a, goal)) {
        // 先走完當前路段，再依新任務重新規劃。
        const next = a.route[0]
        a.route = findPath(this.grid, next ?? a, goal).slice(next ? 0 : 1)
      }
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
      a.bubble = a.pose === 'walking' ? '' : dialogues[a.pose === 'work' ? a.department : a.pose]
    }
  }
}
