import { Container, Graphics, Text } from 'pixi.js'
import type { GameState, PlacedOfficeItem } from '../engine/types'
import { lighting } from './lighting'
import { depth, project, type Point } from './isometric'
import { size, type OfficeGrid } from './officeGrid'

const gold = 0xc8a96a
const ivory = 0xfff6e3
const navy = 0x25374a
const walnut = 0x7a523b
const dark = 0x5c3d2e

export function label(text: string, fontSize: number, fill: number) {
  const t = new Text({
    text,
    resolution: 3,
    style: {
      fontFamily: ['PingFang TC', 'Noto Sans CJK TC', 'sans-serif'],
      fontSize,
      fontWeight: '600',
      fill,
    },
  })
  t.anchor.set(0.5)
  return t
}

function diamond(x: number, y: number, w: number, d: number) {
  return [x, y, x + w, y + w / 2, x + w - d, y + (w + d) / 2, x - d, y + d / 2]
}

// Dimensions are projected half-tile units. Anchor each solid at its base centre.
function box(
  g: Graphics,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  top: number,
  left: number,
  right: number,
  alpha = 1,
) {
  const a = x - (w - d) / 2,
    b = y - (w + d) / 4
  const u = a + w - d,
    v = b + (w + d) / 2
  g.poly([a - d, b + d / 2, u, v, u, v - h, a - d, b + d / 2 - h]).fill({ color: left, alpha })
  g.poly([a + w, b + w / 2, u, v, u, v - h, a + w, b + w / 2 - h]).fill({ color: right, alpha })
  g.poly(diamond(a, b - h, w, d)).fill({ color: top, alpha })
}

export function shadow(g: Graphics, w: number) {
  for (let i = 0; i < 5; i++) g.ellipse(2, 3, w - i * 2, w * 0.42 - i).fill({ color: 0x372c29, alpha: 0.055 })
}

function desk(g: Graphics) {
  shadow(g, 41)
  for (const side of [-1, 1]) {
    box(g, side * 19, side * 9.5, 5, 29, 28, walnut, dark, 0x432b23)
  }
  box(g, 0, -26, 52, 34, 5, 0x98674b, walnut, dark)
  box(g, 0, -31, 52, 34, 1, 0xa77452, gold, walnut)
  box(g, 7, -35, 24, 7, 1, 0x35404a, navy, navy)
  box(g, -18, -35, 9, 12, 1, ivory, 0xb8ad9e, ivory)
  box(g, 0, -30, 11, 7, 2, navy, navy, navy)
  box(g, 0, -32, 3, 3, 9, navy, navy, navy)
  box(g, 0, -38, 24, 2, 17, 0x637180, 0x27384b, 0x536674)
  g.circle(0, -46, 1.6).fill(gold)
  g.moveTo(-10, -42).lineTo(10, -32).stroke({ color: 0x516074, width: 1 })
  g.moveTo(-26, -43).lineTo(-31, -57).lineTo(-23, -68).stroke({ color: gold, width: 2.5 })
  g.poly([-31, -63, -26, -70, -20, -70, -15, -63]).fill(navy)
  g.ellipse(-23, -63, 8, 2).fill(gold)
}

function plant(g: Graphics, rotation = 0) {
  shadow(g, 24)
  box(g, 0, 0, 17, 17, 19, 0x514539, 0xe8dfcb, 0xc2b9a5)
  box(g, 0, -17, 19, 19, 3, 0x67513c, ivory, 0xe6d6b5)
  for (let i = 0; i < 13; i++) {
    const x = Math.sin(i * 2.4 + (rotation * Math.PI) / 180) * (10 + i)
    const y = -61 + i * 2.5
    g.moveTo(0, -19)
      .quadraticCurveTo(x * 0.2 - 7, y, x, y)
      .quadraticCurveTo(x * 0.6 + 5, y + 11, 0, -19)
      .fill([0x315c4b, 0x527860, 0x769572, 0x426951][i % 4]!)
  }
}

function architecture(layer: Container, grid: OfficeGrid) {
  const g = layer.addChild(new Graphics())
  const length = size * 48
  const accent = { 1: gold, 2: 0x397c78, 3: 0x455f80, 4: 0x87633a }[grid.floor]
  shadowBase(g, length)
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      const { x, y } = project({ x: i, y: j })
      const tile = [0xd7cfc1, 0xdad3c7, 0xd5cdbf, 0xd9d0c2][(i * 7 + j * 3 + i * j) % 4]!
      g.poly(diamond(x, y - 23.8, 47.6, 47.6)).fill(i === 6 || j === 6 ? 0xece2cf : tile)
    }
  if (grid.floor > 1) {
    for (const axis of [-1, 1]) {
      const path = g
        .moveTo(0, 288)
        .lineTo(axis * 310, 133)
        .moveTo(0, 288)
        .lineTo(axis * 310, 443)
      path.stroke({ color: accent, width: 28, alpha: 0.85 })
    }
  }
  for (const side of [-1, 1]) {
    const wall = new Graphics()
    layer.addChild(wall)
    wall.scale.x = side
    box(wall, 312, 132, 624, 8, 99, ivory, side === 1 ? 0xe8dfcf : 0xf7efdf, 0xb4a994)
    for (let i = 0; i < 13; i++) {
      const x = i * 48 + 24,
        y = x / 2 - 24
      box(wall, x, y, 48, 6, 6, gold, walnut, dark)
      if (i % 4 === 0) {
        box(wall, x, y, 14, 10, 98, ivory, 0xe2d5bc, 0xb7aa95)
        box(wall, x - 3, y - 48, 6, 5, 24, gold, 0xffe4a1, gold)
        continue
      }
      box(wall, x, y - 19, 47, 4, 70, navy, 0x547487, navy)
      box(wall, x - 2, y - 22, 43, 2, 64, ivory, 0xbad6df, ivory)
      for (let j = 0; j < 4; j++) {
        const dx = j * 10 - 18
        box(
          wall,
          x + dx - 1,
          y - 21 + dx / 2,
          10,
          1,
          13 + ((i * 29 + j * 17) % 29),
          0xdfe9eb,
          0x96b7c4,
          0x87a5b5,
        )
      }
      box(wall, x - 4, y - 18, 49, 9, 4, ivory, 0xbdb4a2, gold)
      box(wall, x - 3, y - 62, 47, 2, 2, ivory, ivory, ivory)
    }
    box(wall, 312, 32, 628, 12, 4, 0xfff9ec, accent, walnut)
  }
}

function shadowBase(g: Graphics, length: number) {
  for (let i = 0; i < 8; i++) {
    g.poly(diamond(0, -12 + i, length + i * 2, length + i * 2)).fill({ color: 0x020a15, alpha: 0.1 })
  }
  box(g, 0, 308, length, length, 18, 0xaaa397, 0x675047, 0x493833)
  box(g, 0, 295, length, length, 3, 0xb5a58d, gold, 0xad884d)
  box(g, 0, 292, length, length, 4, 0xb6ad9e, 0xd4c8b9, 0xb9aa99)
}

// Rotate local floor axes before projection. Vertical dimensions stay upright.
export function drawItem(g: Graphics, item: PlacedOfficeItem) {
  const { rotation, itemType: type } = item
  const quarter = rotation === 90 || rotation === 270
  const sign = rotation >= 180 ? -1 : 1
  const front = rotation === 0 || rotation === 270
  const layers: { depth: number; draw: () => void }[] = []
  function part(
    u: number,
    v: number,
    z: number,
    w: number,
    d: number,
    h: number,
    top: number,
    left = walnut,
    right = dark,
  ) {
    const x = sign * (quarter ? -v : u)
    const y = sign * (quarter ? u : v)
    layers.push({
      depth: z + (x + y) / 2,
      draw: () =>
        box(
          g,
          x - y,
          (x + y) / 2 - z,
          quarter ? d : w,
          quarter ? w : d,
          h,
          top,
          quarter ? right : left,
          quarter ? left : right,
        ),
    })
  }
  shadow(g, 34)
  switch (type) {
    case 'plants':
      plant(g, rotation)
      break
    case 'lamp':
      part(0, 0, 0, 18, 18, 4, navy)
      part(0, 0, 4, 3, 3, 50, gold, gold, gold)
      for (let i = 0; i < 6; i++) part(0, 0, 54 + i * 3, 28 - i * 2, 28 - i * 2, 3, ivory, 0xffdd89, 0xe1b772)
      part(7, 0, 43, 1, 1, 11, gold, gold, gold)
      break
    case 'sofa':
      part(0, 0, 0, 48, 30, 13, gold, navy, navy)
      part(0, -12, 13, 48, 6, 25, 0x699794, 0x345b61, navy)
      for (const side of [-1, 1]) {
        part(side * 10, 2, 13, 19, 22, 7, 0x71a19b, 0x345b61, navy)
        part(side * 22, 2, 13, 4, 25, 16, 0x527f80, navy, navy)
      }
      break
    case 'coffeeBar':
      part(0, 0, 0, 40, 27, 29, walnut, dark, walnut)
      part(0, 0, 29, 43, 30, 4, ivory, 0xd3baa0, 0xc4ab92)
      part(0, -4, 33, 19, 17, 21, 0x74818a, navy, 0x34485a)
      part(0, 8, 33, 7, 7, 9, walnut, ivory, ivory)
      if (front) {
        part(0, 5, 48, 13, 2, 3, gold, gold, gold)
        part(0, 6, 43, 3, 3, 5, navy, navy, navy)
      }
      break
    case 'itSystem':
      part(0, 0, 0, 26, 26, 52, 0x687587, navy, 0x172835)
      if (front)
        for (let i = 0; i < 6; i++) {
          part(0, 14, 2 + i * 8, 23, 2, 5, 0x77858c, 0x3e5869, navy)
          part(7, 16, 3 + i * 8, 3, 2, 3, 0x77e7bf, 0x77e7bf)
        }
      break
    case 'reception':
      part(0, 0, 0, 52, 28, 32, gold, navy, dark)
      part(0, 0, 32, 55, 31, 5, ivory, gold, walnut)
      part(0, -5, 37, 22, 4, 14, gold, navy, dark)
      if (front) for (const x of [-5, 0, 5]) part(x, 15, 6, 3, 2, x ? 12 : 19, gold, gold, gold)
      break
    case 'trophies':
      for (const z of [0, 26]) {
        part(0, 0, z, 42, 20, 5, walnut, dark, navy)
        for (const x of [-10, 10]) {
          part(x, 2, z + 5, 4, 4, 9, gold, gold, gold)
          part(x, 2, z + 14, 6, 6, 4, gold, gold, 0xb59050)
          part(x, 2, z + 18, 11, 10, 5, ivory, gold, 0xb59050)
        }
      }
      break
    case 'ergonomic':
    case 'dualMonitor':
      part(0, 0, 0, 36, 22, 26, walnut, navy, dark)
      part(0, 0, 26, 46, 30, 4, type === 'ergonomic' ? 0x67988c : walnut, gold, walnut)
      for (const x of type === 'dualMonitor' ? [-11, 11] : [0]) {
        part(x, -5, 30, 3, 3, 9, navy, navy, navy)
        part(x, -5, 39, 21, 3, 16, 0x637180, 0x27384b, navy)
        if (front) part(x, -3, 41, 17, 1, 12, navy, 0x6598a4, navy)
      }
      part(0, 8, 30, 19, 6, 2, ivory)
      break
    case 'artWall':
      part(0, 0, 0, 54, 6, 73, gold, walnut, dark)
      if (front) part(0, 4, 6, 48, 2, 61, ivory, navy, gold)
      if (front)
        for (let i = 0; i < 6; i++) part(i * 7 - 17, 6, 9, 7, 1, 18 + 12 * Math.sin(i), gold, 0x78aaa1, gold)
      if (front) part(-10, 6, 46, 11, 1, 11, gold, gold, gold)
      break
    case 'claimRoom':
    case 'meetingRoom':
      part(0, 0, 0, 22, 15, 4, navy, navy, navy)
      part(0, 0, 4, 4, 4, 21, navy, navy, navy)
      part(0, 0, 22, 44, 4, 33, 0x4c5965, navy, navy)
      if (front)
        for (let i = 0; i < 5; i++)
          part(i * 7 - 14, 3, 27, 4, 1, 6 + i * 3, gold, type === 'claimRoom' ? 0xf5ad85 : 0x83cfc9, navy)
  }
  for (const layer of layers.sort((a, b) => a.depth - b.depth)) layer.draw()
}

export function furnish(world: Container, grid: OfficeGrid, state: Readonly<GameState>) {
  const base = world.addChild(new Container())
  base.zIndex = -1
  const shell = base.addChild(new Container())
  architecture(shell, grid)
  const light = lighting(world, base, shell, grid)
  const props: { point: Point; id: string }[] = []
  function at(p: Point) {
    const g = world.addChild(new Graphics())
    g.position.copyFrom(project(p))
    g.zIndex = depth(p)
    return g
  }
  for (const p of grid.partitions) {
    const g = at(p)
    box(g, 0, 0, 48, 4, 37, ivory, 0x85b7c3, 0x678e9e, 0.55)
    box(g, 0, -36, 48, 4, 2, ivory, 0xabbfc2, navy)
    box(g, -23, -11.5, 2, 4, 38, ivory, gold, navy)
  }
  for (const p of grid.plants) plant(at(p))
  for (const p of grid.lounge) {
    const g = at(p)
    shadow(g, 36)
    box(g, 0, 0, 35, 46, 15, 0x6b9186, 0x385b58, 0x4d7770)
    box(g, -14, -20, 9, 46, 22, 0x83a39a, 0x385b58, 0x527a72)
  }
  for (const p of grid.table) {
    const g = at(p)
    shadow(g, 34)
    box(g, 0, 0, 14, 20, 23, walnut, walnut, dark)
    box(g, 0, -22, 48, 36, 5, 0x9c704e, walnut, dark)
    box(g, 2, -28, 14, 10, 1, ivory, gold, gold)
  }
  for (const point of state.office.placedItems) {
    if (point.floor !== grid.floor) continue
    drawItem(at(point), point)
    props.push({ point, id: point.kind === 'equipment' ? point.refId : point.itemType })
  }
  for (const p of grid.seats) desk(at(p))
  return { light, props }
}
