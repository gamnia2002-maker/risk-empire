import { Container, Graphics, Text } from 'pixi.js'
import type { GameState, Workstation } from '../engine/types'
import { lighting } from './lighting'
import { depth, project, type Point } from './isometric'
import type { DecorId } from '../data/office'
import { decorSlots, equipmentSlots, pads, size, zones, type OfficeGrid } from './officeGrid'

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

function desk(g: Graphics, upgrade?: Workstation) {
  shadow(g, 41)
  for (const side of [-1, 1]) {
    box(g, side * 19, side * 9.5, 5, 29, 28, walnut, dark, 0x432b23)
  }
  if (upgrade === 'ergonomic') box(g, 0, -22, 52, 34, 4, gold, 0x67988c, 0x396762)
  box(g, 0, -26, 52, 34, 5, 0x98674b, walnut, dark)
  box(g, 0, -31, 52, 34, 1, 0xa77452, gold, walnut)
  box(g, 7, -35, 24, 7, 1, 0x35404a, navy, navy)
  box(g, -18, -35, 9, 12, 1, ivory, 0xb8ad9e, ivory)
  for (const offset of upgrade === 'dualMonitor' ? [-12, 12] : [0]) {
    const y = -30 + offset / 2
    box(g, offset, y, 11, 7, 2, navy, navy, navy)
    box(g, offset, y - 2, 3, 3, 9, navy, navy, navy)
    box(g, offset, y - 8, 24, 2, 17, 0x637180, 0x27384b, 0x536674)
    g.circle(offset, y - 16, 1.6).fill(gold)
    g.moveTo(offset - 10, y - 12)
      .lineTo(offset + 10, y - 2)
      .stroke({ color: 0x516074, width: 1 })
  }
  g.moveTo(-26, -43).lineTo(-31, -57).lineTo(-23, -68).stroke({ color: gold, width: 2.5 })
  g.poly([-31, -63, -26, -70, -20, -70, -15, -63]).fill(navy)
  g.ellipse(-23, -63, 8, 2).fill(gold)
  if (upgrade === 'ergonomic') {
    box(g, 0, -4, 33, 23, 3, 0x688b86, navy, navy)
    box(g, -17, -18, 6, 3, 5, gold, navy, gold)
  }
}

function plant(g: Graphics) {
  shadow(g, 24)
  box(g, 0, 0, 17, 17, 19, 0x514539, 0xe8dfcb, 0xc2b9a5)
  box(g, 0, -17, 19, 19, 3, 0x67513c, ivory, 0xe6d6b5)
  for (let i = 0; i < 13; i++) {
    const x = Math.sin(i * 2.4) * (10 + i)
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
  for (const z of zones) {
    const p = project(z)
    g.poly(diamond(p.x, p.y - 22, 236, 236))
      .fill({ color: z.accent, alpha: 0.07 })
      .stroke({ color: z.accent, width: 2, alpha: 0.8 })
    if (!grid.expanded) {
      const q = project({ x: z.x + 2, y: z.y + 3.7 })
      g.poly(diamond(q.x, q.y - 44, 88, 88)).fill({ color: z.accent, alpha: 0.13 })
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

function equipment(g: Graphics, slot: string) {
  shadow(g, 34)
  if (slot.startsWith('coffee')) {
    box(g, 0, 0, 27, 42, 29, walnut, dark, walnut)
    box(g, 0, -29, 30, 45, 4, ivory, 0xd3baa0, 0xc4ab92)
    box(g, 3, -33, 19, 19, 21, 0x74818a, navy, 0x34485a)
    g.roundRect(5, -47, 8, 8, 2).fill(ivory).circle(9, -50, 1.6).fill(gold)
  } else if (slot === 'itSystem') {
    box(g, 0, 0, 26, 29, 52, 0x687587, navy, 0x172835)
    for (let i = 0; i < 6; i++) {
      box(g, -15, -2 - i * 8, 23, 1, 5, 0x77858c, 0x3e5869, navy)
      g.circle(-9, -2 - i * 8, 1.4).fill(0x77e7bf)
    }
  } else {
    box(g, 0, 0, 22, 15, 4, navy, navy, navy)
    box(g, 0, -4, 4, 4, 24, navy, navy, navy)
    box(g, 0, -22, 44, 4, 33, 0x4c5965, navy, navy)
    if (slot === 'claimRoom') {
      g.poly([-20, -46, -9, -45, 0, -34, 8, -36, 18, -23]).stroke({ color: 0xf5ad85, width: 3 })
      for (const x of [-10, 0, 10]) g.circle(x, -37 + x / 2, 2).fill(ivory)
      box(g, 0, -21, 47, 6, 2, gold, walnut, dark)
      return
    }
    const color = 0x83cfc9
    for (let i = 0; i < 5; i++) box(g, -17 + i * 7, -33 + i * 3.5, 4, 1, 6 + i * 3, color, color, color)
  }
}

function furniture(g: Graphics, id: DecorId) {
  if (id === 'plants') return plant(g)
  shadow(g, 38)
  switch (id) {
    case 'artWall':
      box(g, 0, 0, 66, 5, 76, gold, walnut, dark)
      box(g, -4, -8, 56, 2, 62, ivory, navy, gold)
      g.circle(-14, -50, 10).fill(gold)
      g.poly([-31, -34, -12, -40, 0, -22, 12, -30, 23, -14, 23, 1, -31, -26]).fill(0x78aaa1)
      break
    case 'sofa':
      box(g, 0, 0, 72, 34, 13, gold, walnut, dark)
      box(g, 14, -20, 72, 8, 26, 0x699794, 0x345b61, navy)
      for (const x of [-17, 17]) box(g, x, x / 2 - 12, 33, 32, 9, 0x62908b, 0x345b61, navy)
      for (const x of [-34, 34]) box(g, x, x / 2 - 12, 6, 34, 18, 0x527f80, navy, navy)
      break
    case 'reception':
      box(g, 0, 0, 70, 28, 32, gold, navy, dark)
      box(g, 0, -32, 74, 32, 5, ivory, gold, walnut)
      box(g, 0, -38, 22, 5, 14, gold, navy, dark)
      for (const x of [-6, 0, 6]) box(g, x - 15, x / 2 - 4, 3, 1, x ? 12 : 19, gold, gold, gold)
      break
    case 'trophies':
      box(g, 0, 0, 20, 46, 54, gold, dark, navy)
      for (const y of [-7, -31]) {
        box(g, 3, y, 23, 46, 3, walnut, dark, gold)
        for (const x of [1, 19]) {
          const h = y - x / 2 + 1
          g.rect(x - 2, h - 10, 4, 10).fill(gold)
          g.poly([x - 7, h - 18, x + 7, h - 18, x + 4, h - 9, x - 4, h - 9]).fill(0xffdb81)
        }
      }
      break
    case 'lamp':
      g.ellipse(0, 0, 15, 7).fill(navy).rect(-2, -64, 4, 64).fill(gold)
      g.poly([-19, -53, 19, -53, 12, -77, -12, -77]).fill(ivory)
      g.ellipse(0, -53, 19, 7).fill(0xffdd89).ellipse(0, -77, 12, 5).fill(gold)
  }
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
  for (const { floor, decorId } of state.office.decor) {
    if (floor !== grid.floor) continue
    const point = decorSlots[decorId]
    furniture(at(point), decorId)
    props.push({ point, id: decorId })
  }
  for (const p of pads) {
    const g = at(p)
    const item = state.equipment.find((i) => i.floorId === grid.floor && i.slotId === p.slotId)
    if (item) {
      equipment(g, p.slotId)
      props.push({ point: p, id: item.id })
    } else
      g.poly(diamond(0, -16, 32, 32))
        .fill({ color: navy, alpha: 0.05 })
        .stroke({ color: 0xab9267, width: 1.5 })
  }
  for (const p of grid.seats) {
    const employee = state.employees.find((e) => e.seatId === p.seatId)
    const item = state.equipment.find((i) => 'employeeId' in i && i.employeeId === employee?.id)
    const g = at(p)
    if (
      !item &&
      [equipmentSlots.ergonomic, equipmentSlots.dualMonitor].some((q) => q.x === p.x && q.y === p.y)
    ) {
      g.poly(diamond(0, -22, 44, 44)).stroke({ color: gold, width: 1.5 })
    }
    if (item) props.push({ point: p, id: item.id })
    desk(g, item && 'employeeId' in item ? item.type : undefined)
  }
  return { light, props }
}
