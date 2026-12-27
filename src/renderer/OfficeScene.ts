import { isAbnormalMood } from '../engine/employees/mood'
import { tr } from '../i18n'
import type { Floor } from '../data/office'
import { Application, Container, Graphics } from 'pixi.js'
import type { Department, GameState } from '../engine/types'
import { camera } from './camera'
import { weeklyLight, type Daylight } from './daylight'
import { moodIcon, drawCharacter } from './characters'
import { OfficeController } from './controller'
import { depth, project, unproject, type Point } from './isometric'
import { furnish, label } from './officeArt'
import { zoneAt, zones } from './officeGrid'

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
  private figures = new Map<string, { body: Graphics; icon: Graphics; last: string; mood: string }>()
  private decor?: ReturnType<typeof furnish>
  private mode: Daylight = 'morning'
  private initialized = false
  private captions = zones.map((z) => label(tr(z.name), 16, 0xfff6e3))
  private signs = zones.map((z, i) => {
    const sign = new Container()
    const plate = sign.addChild(new Graphics()).roundRect(-36, -14, 72, 28, 5).fill(0x203044)
    plate.roundRect(-32, -9, 4, 18, 2).fill(z.accent)
    sign.addChild(this.captions[i]!).x = 3
    return sign
  })
  private bubble = new Container()
  private bubblePlate = this.bubble.addChild(new Graphics())
  private line = label('', 15, 0x172a3c)
  private selected: string | null = null
  private marker = new Graphics().ellipse(0, 0, 22, 11).stroke({ color: 0xffda82, width: 3 })

  select(id: string | null, department: Department | null) {
    if (this.initialized && this.selected !== id) this.app.start()
    this.selected = id
    this.signs.forEach((sign, i) => {
      const tint = department === zones[i]?.department ? 0xffcf75 : 0xffffff
      if (this.initialized && sign.tint !== tint) this.app.start()
      sign.tint = tint
    })
  }

  private layout = ''

  constructor(
    private selectEmployee: (id: string) => void,
    private selectDepartment: (d: Department) => void,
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
    overlay.addChild(...this.signs, this.bubble)
    this.bubble.addChild(this.line)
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
    this.captions.forEach((caption, i) => {
      caption.text = tr(zones[i]!.name)
    })
    this.mode = mode
    const c = this.controller
    if (floor !== c.grid.floor) this.camera?.recenter()
    c.syncState(state, floor)
    this.app.ticker.maxFPS = c.paused || c.reduced ? 12 : 30
    const layout = JSON.stringify([
      floor,
      c.grid.seats.length,
      state.office.decor.filter((d) => d.floor === floor),
      state.equipment,
      c.away,
      c.actors.map((a) => [a.id, a.seatId]),
    ])
    if (layout !== this.layout) {
      this.layout = layout
      this.marker.removeFromParent()
      clear(this.world)
      this.world.addChild(this.marker)
      this.decor = furnish(this.world, c.grid, state)
      this.initialized = false
      for (const f of this.figures.values()) f.icon.destroy()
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
    if (dt && settled && (c.paused || c.reduced)) this.app.stop()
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
      figure.body.position.copyFrom(project(a))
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
    const scale = Math.min(1.2, Math.max(0.76, this.world.scale.x))
    zones.forEach((z, i) => {
      const sign = this.signs[i]!
      sign.position.copyFrom(this.world.toGlobal(project({ x: z.x + 1.95, y: z.y + 4.95 })))
      sign.scale.set(scale)
      const margin = 36 * scale + 8
      const width = this.app.screen.width
      if (sign.x > -margin && sign.x < width + margin)
        sign.x = Math.max(margin, Math.min(width - margin, sign.x))
    })
    const speaker = c.actors[Math.floor(c.time / 7) % c.actors.length]
    this.bubble.visible = !!speaker?.bubble && c.time % 7 < 4
    if (!speaker || !this.bubble.visible) return
    if (this.line.text !== tr(speaker.bubble)) {
      this.line.text = tr(speaker.bubble)
      const w = this.line.width / 2 + 12
      this.bubblePlate
        .clear()
        .roundRect(-w, -16, w * 2, 32, 8)
        .fill(0xfffaed)
        .poly([-6, 15, 0, 22, 6, 15])
        .fill(0xfffaed)
    }
    this.bubble.scale.set(scale)
    this.bubble.position.copyFrom(this.world.toGlobal(project(speaker)))
    this.bubble.y -= 80 * this.world.scale.x + 32 * scale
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
    for (const [id, { icon }] of this.figures)
      if (icon.visible) target(icon, 22, 22, () => this.selectEmployee(id))
    for (const a of this.snapshot()) {
      target(a.screen, 19 * scale, 38 * scale, () => this.selectEmployee(a.id))
    }
    this.signs.forEach((sign, i) =>
      target(sign, sign.width / 2, sign.height / 2, () => this.selectDepartment(zones[i]!.department)),
    )
    const hit = targets.sort((a, b) => a.distance - b.distance)[0]
    if (hit) return hit.select()
    this.selectEquipment(null)
    const zone = zoneAt(unproject(local))
    if (zone) this.selectDepartment(zone.department)
  }

  destroy() {
    this.observer?.disconnect()
    this.camera?.destroy()
    this.app.destroy(true, { children: true })
  }
}
