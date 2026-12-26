import type { Container } from 'pixi.js'
import type { Point } from './isometric'
import { size } from './officeGrid'

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v))
const span = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const center = ([a, b]: Point[]) => (b ? { x: (a!.x + b.x) / 2, y: (a!.y + b.y) / 2 } : a!)

export function camera(
  canvas: HTMLCanvasElement,
  world: Container,
  tap: (point: Point) => void,
  redraw: () => void,
) {
  const pointers = new Map<number, Point>()
  const events = new AbortController()
  const options = { signal: events.signal }
  let start: Point | undefined
  let width = 1,
    height = 1,
    fit = 1,
    zoom = 1,
    x = 0,
    y = 0
  const w = size * 96 + 48,
    h = size * 48 + 160
  world.pivot.set(0, (size - 1) * 24 - 40)
  function apply() {
    const scale = fit * zoom
    x = clamp(x, Math.max(0, (w * scale - width) / 2))
    y = clamp(y, Math.max(0, (h * scale - height) / 2))
    world.scale.set(scale)
    world.position.set(width / 2 + x, height / 2 + y)
    redraw()
  }
  function move(from: Point, to: Point, factor: number) {
    const next = Math.min(6, Math.max(1, zoom * factor))
    x = to.x - width / 2 - ((from.x - width / 2 - x) * next) / zoom
    y = to.y - height / 2 - ((from.y - height / 2 - y) * next) / zoom
    zoom = next
    apply()
  }
  const point = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  canvas.style.touchAction = 'none'
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      move(point(e), point(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0015)))
    },
    { ...options, passive: false },
  )
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, point(e))
      start = pointers.size === 1 ? point(e) : undefined
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!pointers.has(e.pointerId)) return
      const prev = [...pointers.values()]
      pointers.set(e.pointerId, point(e))
      const now = [...pointers.values()]
      if (start && span(start, point(e)) > 5) start = undefined
      move(
        center(prev),
        center(now),
        now.length > 1 ? span(now[0]!, now[1]!) / Math.max(1, span(prev[0]!, prev[1]!)) : 1,
      )
    },
    options,
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (pointers.delete(e.pointerId) && start && span(start, point(e)) <= 5) tap(point(e))
      start = undefined
    },
    options,
  )
  for (const event of ['pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(
      event,
      (e) => {
        pointers.delete(e.pointerId)
        start = undefined
      },
      options,
    )
  }
  const portrait = (w: number, h: number) => h > w * 1.15
  function recenter() {
    zoom = portrait(width, height) ? 1.65 : 1
    x = y = 0
    apply()
  }
  return {
    recenter,
    resize(a: number, b: number) {
      const reset = width === 1 || portrait(width, height) !== portrait(a, b)
      width = a
      height = b
      fit = Math.min(width / w, height / h)
      if (reset) recenter()
      else apply()
    },
    destroy: () => events.abort(),
  }
}
