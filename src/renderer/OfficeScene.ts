import { Application, Container, Graphics } from 'pixi.js'
import type { Department, GameState } from '../engine/types'
import { camera } from './camera'
import { drawCharacter } from './characters'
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
  private figures = new Map<string, { body: Graphics; last: string }>()
  private signs = zones.map((z) => {
    const sign = new Container()
    const plate = sign.addChild(new Graphics()).roundRect(-36, -14, 72, 28, 5).fill(0x203044)
    plate.roundRect(-32, -9, 4, 18, 2).fill(z.accent)
    sign.addChild(label(z.name, 16, 0xfff6e3)).x = 3
    return sign
  })
  private bubble = new Container()
  private bubblePlate = this.bubble.addChild(new Graphics())
  private line = label('', 15, 0x172a3c)
  private selected: string | null = null
  private marker = new Graphics().ellipse(0, 0, 22, 11).stroke({ color: 0xffda82, width: 3 })

  select(id: string | null, department: Department | null) {
    this.selected = id
    this.signs.forEach((sign, i) => {
      sign.tint = department === zones[i]?.department ? 0xffcf75 : 0xffffff
    })
  }

  private layout = ''

  constructor(
    private selectEmployee: (id: string) => void,
    private selectDepartment: (d: Department) => void,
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

  attach(host: HTMLElement, state: Readonly<GameState>) {
    const { app, world, overlay } = this
    host.appendChild(app.canvas)
    app.canvas.style.display = 'block'
    app.stage.addChild(world, overlay)
    world.sortableChildren = true
    overlay.addChild(...this.signs, this.bubble)
    this.bubble.addChild(this.line)
    this.camera = camera(app.canvas, world, (p) => this.tap(p))
    const resize = () => {
      const w = host.clientWidth || 1,
        h = host.clientHeight || 1
      app.renderer.resize(w, h)
      this.camera!.resize(w, h)
    }
    this.observer = new ResizeObserver(resize)
    this.observer.observe(host)
    resize()
    this.syncState(state)
    app.ticker.add((ticker) => this.update(ticker.deltaMS / 1000))
    app.start()
  }

  syncState(state: Readonly<GameState>) {
    const c = this.controller
    c.syncState(state)
    this.app.ticker.maxFPS = c.paused || c.reduced ? 12 : 30
    const layout = JSON.stringify([state.office.expanded, state.equipment, c.actors.map((a) => [a.id, a.seatId])])
    if (layout !== this.layout) {
      this.layout = layout
      this.marker.removeFromParent()
      clear(this.world)
      this.world.addChild(this.marker)
      this.figures.clear()
      furnish(this.world, c.grid, state)
      for (const a of c.actors) this.figures.set(a.id, { body: this.world.addChild(new Graphics()), last: '' })
    }
    this.world.tint = [0xfff9ef, 0xffffff, 0xfff4e7, 0xf1f4ff][state.gameDay % 4]!
    this.update(0)
  }

  private update(dt: number) {
    const c = this.controller
    c.advance(dt)
    this.marker.visible = false
    const frame = Math.floor(c.time * 12) % 8
    for (const a of c.actors) {
      const figure = this.figures.get(a.id)!
      const key = a.pose + a.department + (['walking', 'work', 'overtime'].includes(a.pose) ? frame : '')
      if (figure.last !== key) {
        drawCharacter(figure.body, a, frame)
        figure.last = key
      }
      figure.body.position.copyFrom(project(a))
      if (a.id === this.selected) {
        this.marker.visible = true
        this.marker.position.copyFrom(project(a))
        this.marker.zIndex = depth(a)
      }
      figure.body.zIndex = depth(a) + 0.1
    }
    const scale = Math.min(1.2, Math.max(0.76, this.world.scale.x))
    zones.forEach((z, i) => {
      const sign = this.signs[i]!
      sign.position.copyFrom(this.world.toGlobal(project({ x: z.x + 1.95, y: z.y + 4.95 })))
      sign.scale.set(scale)
    })
    const speaker = c.actors[Math.floor(c.time / 7) % c.actors.length]
    this.bubble.visible = !!speaker?.bubble && c.time % 7 < 4
    if (!speaker || !this.bubble.visible) return
    if (this.line.text !== speaker.bubble) {
      this.line.text = speaker.bubble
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
    this.bubble.y -= 70 * this.world.scale.x + 22 * scale
  }

  snapshot() {
    return this.controller.actors.map(({ id, seatId, x, y, pose }) => {
      const point = this.world.toGlobal(project({ x, y }))
      return { id, seatId, x, y, pose, screen: { x: point.x, y: point.y - 30 * this.world.scale.x } }
    })
  }

  private tap(p: Point) {
    const local = this.world.toLocal(p)
    const i = this.signs.findIndex((s) => s.getBounds().containsPoint(p.x, p.y))
    if (zones[i]) return this.selectDepartment(zones[i].department)
    const hit = this.snapshot()
      .filter((a) => {
        const q = project(a)
        return Math.abs(q.x - local.x) < 19 && local.y >= q.y - 68 && local.y <= q.y + 4
      })
      .sort((a, b) => depth(b) - depth(a))[0]
    if (hit) return this.selectEmployee(hit.id)
    const zone = zoneAt(unproject(local))
    if (zone) this.selectDepartment(zone.department)
  }

  destroy() {
    this.observer?.disconnect()
    this.camera?.destroy()
    this.app.destroy(true, { children: true })
  }
}
