import { isAbnormalMood } from '../engine/employees/mood'
import { validatePlacement } from '../engine/office/placement'
import type { LayoutDraft } from '../state/uiStore'
import { copy } from '../i18n'
import type { Floor } from '../data/office'
import { Application, Container, Graphics } from 'pixi.js'
import type { Department, GameState } from '../engine/types'
import { camera } from './camera'
import { weeklyLight, type Daylight } from './daylight'
import { moodIcon, drawCharacter, departmentBadge } from './characters'
import { OfficeController } from './controller'
import { depth, project, unproject, type Point } from './isometric'
import { drawItem, furnish, label } from './officeArt'
import { size } from './officeGrid'

function clear(container: Container) {
  for (const child of container.removeChildren()) child.destroy({ children: true })
}

export class OfficeScene {
  private app = new Application()
  private world = new Container()
  private overlay = new Container()
  private controller = new OfficeController()
  private observer?: ResizeObserver
  private camera?: ReturnType<typeof camera>
  private leave = new Map<string, Graphics>()
  private figures = new Map<
    string,
    { body: Graphics; badge: Container; icon: Graphics; last: string; mood: string }
  >()
  private decor?: ReturnType<typeof furnish>
  private mode: Daylight = 'morning'
  private initialized = false
  private focus: Department | null = null
  private draft: LayoutDraft | null = null
  private state!: Readonly<GameState>
  private grid = new Graphics()
  private ghost = new Graphics()
  private spotlight = new Graphics().ellipse(0, 0, 27, 14).stroke({ color: 0xffd17a, width: 4 })
  private located = ''
  private expires = 0
  private bubbles = Array.from({ length: 2 }, () => {
    const group = this.overlay.addChild(new Container())
    const plate = group.addChild(new Graphics())
    const text = group.addChild(label('', 14, 0x172a3c))
    text.style.wordWrap = true
    text.style.wordWrapWidth = 244
    text.style.align = 'center'
    return { group, plate, text }
  })
  private selected: string | null = null
  private marker = new Graphics().ellipse(0, 0, 22, 11).stroke({ color: 0xffda82, width: 3 })

  select(id: string | null, department: Department | null) {
    if (this.initialized && this.selected !== id) this.app.start()
    this.selected = id
    if (this.initialized && this.focus !== department) this.app.start()
    this.focus = department
  }

  locate(id: string) {
    const actor = this.controller.actors.find((a) => a.id === id)
    if (!actor) return
    this.located = id
    this.expires = performance.now() + 3000
    this.camera?.locate(project(actor), this.controller.reduced)
    this.app.start()
  }

  edit(draft: LayoutDraft | null) {
    if (!!this.draft !== !!draft) {
      this.camera?.edit(!!draft)
      this.expires = 0
    }
    this.draft = draft
    this.overlay.alpha = draft ? 0.75 : 1
    this.grid.clear()
    this.ghost.clear()
    this.app.start()
    if (!draft) return
    const floor = this.controller.grid.floor
    const item = this.state.office.placedItems.find((i) => i.floor === floor && i.id === draft.itemId)
    const target = draft.tile ?? item
    for (let x = 0; x < size; x++)
      for (let y = 0; y < size; y++) {
        const p = project({ x, y })
        const active = target?.x === x && target.y === y
        const valid = item && validatePlacement(this.state, { floor, x, y, ignoreItemId: item.id }).ok
        const color = item ? (valid ? 0x008862 : 0xbc284b) : 0x20354a
        this.grid
          .poly([p.x, p.y - 24, p.x + 48, p.y, p.x, p.y + 24, p.x - 48, p.y])
          .fill({ color, alpha: active ? 0.82 : valid ? 0.09 : 0.26 })
          .stroke({ color: active ? 0xffe3a0 : 0x233e52, width: active ? 5 : 1.6, alpha: active ? 1 : 0.65 })
      }
    if (item && target) {
      const rotation = draft.rotation ?? item.rotation
      this.ghost.position.copyFrom(project(target))
      drawItem(this.ghost, { ...item, rotation })
      this.ghost.alpha = 0.76
      const front = project(
        [
          { x: 0, y: 1 },
          { x: -1, y: 0 },
          { x: 0, y: -1 },
          { x: 1, y: 0 },
        ][rotation / 90]!,
      )
      this.ghost
        .circle(front.x * 0.46, front.y * 0.46, 6)
        .fill(0xffdf92)
        .stroke({ color: 0x172a3c, width: 2 })
    }
  }

  private layout = ''

  constructor(
    private selectEmployee: (id: string) => void,
    private selectDepartment: (d: Department) => void,
    private onDraft: (draft: LayoutDraft) => void,
    private selectEquipment: (id: string | null) => void,
  ) {}

  async init() {
    await this.app.init({
      preference: ['webgl', 'canvas'],
      background: 0x000000,
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(2, window.devicePixelRatio),
      autoDensity: true,
      autoStart: false,
    })
  }

  attach(host: HTMLElement, state: Readonly<GameState>, mode?: Daylight, floor: Floor = 1) {
    const { app, world, overlay } = this
    host.appendChild(app.canvas)
    app.canvas.style.display = 'block'
    app.stage.addChild(world, overlay)
    world.sortableChildren = true
    this.grid.zIndex = 110
    this.ghost.zIndex = 111
    this.spotlight.zIndex = 101
    this.camera = camera(
      app.canvas,
      world,
      (p) => this.tap(p),
      () => app.start(),
    )
    const resize = () => {
      const w = host.clientWidth || 1,
        h = host.clientHeight || 1
      app.renderer.resize(w, h)
      this.camera!.resize(w, h)
    }
    this.observer = new ResizeObserver(resize)
    this.observer.observe(host)
    resize()
    this.syncState(state, mode, floor)
    app.ticker.add((ticker) => this.update(ticker.deltaMS / 1000))
    app.start()
  }

  recenter() {
    this.camera?.recenter()
    this.update(0)
  }

  syncState(state: Readonly<GameState>, mode = weeklyLight(state.gameDay), floor: Floor = 1) {
    this.app.start()
    this.state = state
    this.mode = mode
    const c = this.controller
    if (floor !== c.grid.floor) this.camera?.recenter()
    c.syncState(state, floor)
    this.app.ticker.maxFPS = c.paused || c.reduced ? 12 : 30
    const layout = JSON.stringify([
      floor,
      c.grid.seats.length,
      state.office.placedItems.filter((d) => d.floor === floor),
      state.equipment,
      c.away,
      c.actors.map((a) => [a.id, a.seatId, a.department, state.initialSeed]),
    ])
    if (layout !== this.layout) {
      this.layout = layout
      for (const layer of [this.marker, this.grid, this.ghost, this.spotlight]) layer.removeFromParent()
      clear(this.world)
      this.world.addChild(this.marker, this.grid, this.ghost, this.spotlight)
      this.decor = furnish(this.world, c.grid, state)
      this.initialized = false
      for (const f of this.figures.values()) {
        f.icon.destroy()
        f.badge.destroy({ children: true })
      }
      this.figures.clear()
      for (const badge of this.leave.values()) badge.destroy()
      this.leave.clear()
      for (const seat of c.away) {
        const chair = this.world.addChild(new Graphics())
        chair.position.copyFrom(project(seat))
        chair.zIndex = depth(seat)
        chair.roundRect(-14, -34, 28, 25, 6).fill(0x35465b).ellipse(0, -10, 15, 6).fill(0x526277)
        const badge = this.overlay.addChild(new Graphics())
        moodIcon(badge, 'away')
        this.leave.set(seat.id, badge)
      }
      for (const a of c.actors)
        this.figures.set(a.id, {
          body: this.world.addChild(new Graphics()),
          badge: this.overlay.addChild(departmentBadge(a.department)),
          icon: this.overlay.addChild(new Graphics()),
          last: '',
          mood: '',
        })
    }

    this.update(0)
  }

  private update(dt: number) {
    const c = this.controller
    c.advance(dt)
    const settled = this.decor?.light(this.mode, dt, !this.initialized || c.reduced)
    const remaining = this.expires - performance.now()
    this.spotlight.visible = false
    if (c.paused && !c.reduced) this.app.ticker.maxFPS = remaining > 0 ? 30 : 12
    if (remaining <= 0 && dt && settled && (c.paused || c.reduced)) this.app.stop()
    this.initialized = true
    this.marker.visible = false
    const frame = Math.floor(c.time * 12) % 8
    for (const a of c.actors) {
      const figure = this.figures.get(a.id)!
      const key = [a.pose, a.direction, a.department, a.upgrade, a.mood, frame].join('/')
      if (figure.last !== key) {
        drawCharacter(figure.body, a, frame)
        if (figure.mood !== a.mood) {
          moodIcon(figure.icon, a.mood)
          figure.mood = a.mood
        }
        figure.last = key
      }
      figure.icon.visible = window.innerWidth >= 768 || isAbnormalMood(a.mood)
      const opacity = this.focus && this.focus !== a.department ? 0.25 : 1
      figure.body.alpha = figure.icon.alpha = figure.badge.alpha = opacity
      figure.body.position.copyFrom(project(a))
      // Project the floor anchor directly, independent of the stride and head bob.
      figure.badge.position.copyFrom(this.world.toGlobal(project(a)))
      figure.badge.scale.set(Math.min(1.25, Math.max(0.86, this.world.scale.x)))
      figure.badge.y += 12 * figure.badge.scale.y
      if (a.id === this.located && remaining > 0) {
        this.spotlight.visible = true
        this.spotlight.position.copyFrom(project(a))
        this.spotlight.scale.set(c.reduced ? 1 : 1 + 0.18 * Math.sin(remaining / 145))
      }
      const icon = figure.icon
      icon.position.copyFrom(this.world.toGlobal(project(a)))
      icon.scale.set(Math.min(1.3, Math.max(0.78, this.world.scale.x)))
      icon.x += 19 * icon.scale.x
      icon.y -= 62 * this.world.scale.x + 5 + Math.sin(c.time * 3 + a.style) * 2
      if (a.id === this.selected) {
        this.marker.visible = true
        this.marker.position.copyFrom(project(a))
        this.marker.zIndex = depth(a)
      }
      figure.body.zIndex = depth(a) + 0.1
    }
    for (const seat of c.away) {
      const badge = this.leave.get(seat.id)!
      badge.position.copyFrom(this.world.toGlobal(project(seat)))
      badge.y -= 32 * this.world.scale.x
    }
    this.bubbles.forEach(({ group, plate, text }, i) => {
      const chat = c.conversations[i]
      const speaker = c.actors.find((a) => a.id === chat?.speaker)
      group.visible = !!speaker && !this.draft
      if (!chat || !speaker) return
      const line = copy(chat.line.zh, chat.line.en)
      if (text.text !== line) {
        text.text = line
        const w = text.width / 2 + 12,
          h = text.height / 2 + 8
        plate
          .clear()
          .roundRect(-w, -h, w * 2, h * 2, 9)
          .fill(0xfffaed)
          .poly([-6, h - 1, 0, h + 6, 6, h - 1])
          .fill(0xfffaed)
      }
      group.position.copyFrom(this.world.toGlobal(project(speaker)))
      group.y -= 78 * this.world.scale.x + group.height / 2 + 14
      group.x = Math.max(group.width / 2 + 6, Math.min(this.app.screen.width - group.width / 2 - 6, group.x))
      group.y = Math.max(group.height / 2 + 6, group.y)
      const first = this.bubbles[0]!.group
      if (
        i &&
        Math.abs(first.x - group.x) < (first.width + group.width) / 2 &&
        Math.abs(first.y - group.y) < (first.height + group.height) / 2
      )
        group.y = first.y - (first.height + group.height) / 2 - 6
    })
  }

  snapshot() {
    return this.controller.actors.map(({ id, seatId, x, y, pose, direction, mood }) => {
      const point = this.world.toGlobal(project({ x, y }))
      return {
        id,
        seatId,
        x,
        y,
        pose,
        direction,
        mood,
        screen: { x: point.x, y: point.y - 30 * this.world.scale.x },
      }
    })
  }

  private tap(p: Point) {
    const local = this.world.toLocal(p)
    if (this.draft) {
      const point = unproject(local)
      const tile = { x: Math.round(point.x), y: Math.round(point.y) }
      if (this.draft.itemId) this.onDraft({ ...this.draft, tile })
      else {
        const item = this.state.office.placedItems.find(
          (i) => i.floor === this.controller.grid.floor && i.x === tile.x && i.y === tile.y,
        )
        if (item) this.onDraft({ itemId: item.id })
      }
      return
    }
    const scale = this.world.scale.x
    const targets: { distance: number; select: () => void }[] = []
    function target(q: Point, w: number, h: number, select: () => void) {
      const x = Math.abs(q.x - p.x),
        y = Math.abs(q.y - p.y)
      if (x <= Math.max(22, w) && y <= Math.max(22, h)) targets.push({ distance: Math.hypot(x, y), select })
    }
    for (const { point, id } of this.decor?.props ?? []) {
      const q = this.world.toGlobal(project(point))
      target({ x: q.x, y: q.y - 27 * scale }, 34 * scale, 32 * scale, () => this.selectEquipment(id))
    }
    for (const [id, badge] of this.leave) target(badge, 22, 22, () => this.selectEmployee(id))
    for (const [id, { icon, badge }] of this.figures) {
      if (icon.visible) target(icon, 22, 22, () => this.selectEmployee(id))
      const actor = this.controller.actors.find((a) => a.id === id)
      if (actor) target(badge, badge.width / 2, 22, () => this.selectDepartment(actor.department))
    }
    for (const a of this.snapshot()) {
      target(a.screen, 19 * scale, 38 * scale, () => this.selectEmployee(a.id))
    }
    const hit = targets.sort((a, b) => a.distance - b.distance)[0]
    if (hit) return hit.select()
    this.selectEquipment(null)
  }

  destroy() {
    this.observer?.disconnect()
    this.camera?.destroy()
    this.app.destroy(true, { children: true })
  }
}
