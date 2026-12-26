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

  syncState(state: Readonly<GameState>) {
    const rebuild = this.grid.expanded !== state.office.expanded
    if (rebuild) this.grid = createOfficeGrid(state.office.expanded)
    this.reduced = state.settings.reducedMotion
    this.paused = !state.speed
    const previous = new Map(this.actors.map((a) => [a.id, a]))
    this.actors = []
    for (const e of state.employees) {
      const home = this.grid.seats.find((s) => s.seatId === e.seatId)?.interaction
      if (!home || e.floorId !== 1) continue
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
    let breaks = 0,
      meetings = 0
    for (const a of this.actors) {
      const phase = (this.time + 31 + a.style * 13) % 64
      const breakTime = a.rest || (a.activity === 'idle' && phase >= 36 && phase < 48)
      const pose = breakTime ? 'coffee' : a.activity
      const goal =
        (pose === 'coffee' ? breakSpots[breaks++] : pose === 'meeting' ? meetingSpots[meetings++] : a.home) ??
        a.home
      if (this.reduced) {
        Object.assign(a, goal)
        a.route = []
      } else if (distance(a.route.at(-1) ?? a, goal)) {
        // Finish the current edge before rerouting, even on a mid-step task change.
        const next = a.route[0]
        a.route = findPath(this.grid, next ?? a, goal).slice(next ? 0 : 1)
      }
      const step = a.route[0]
      if (step) {
        const fraction = distance(a, step) ? Math.min(1, (dt * 2.6) / distance(a, step)) : 1
        a.x += (step.x - a.x) * fraction
        a.y += (step.y - a.y) * fraction
        if (fraction === 1) a.route.shift()
      }
      a.pose = a.route.length ? 'walking' : pose
      a.bubble = a.pose === 'walking' ? '' : dialogues[a.pose === 'work' ? a.department : a.pose]
    }
  }
}
