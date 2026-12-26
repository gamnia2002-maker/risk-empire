import { Graphics } from 'pixi.js'
import type { Actor } from './controller'
import { shadow } from './officeArt'
import { zones } from './officeGrid'

export function drawCharacter(g: Graphics, actor: Actor, frame: number) {
  const { style, pose } = actor
  const suit = [0x283950, 0x445562, 0x7c4950, 0x335657, 0x534d5d][style % 5]!
  const hair = [0x2c2526, 0x51392d, 0x312124, 0x754533][(style + Math.floor(style / 4)) % 4]!
  const skin = [0xf0bc94, 0xd79c74, 0xf4c59e][style % 3]!
  const accent = zones.find((z) => z.department === actor.department)!.accent
  const walking = pose === 'walking'
  const seated = !walking && pose !== 'coffee' && pose !== 'meeting'
  const stride = walking ? Math.sin((frame * Math.PI) / 4) : 0
  const ink = 0x192431
  g.clear()
  shadow(g, 18)
  if (seated) {
    g.roundRect(-16, -40, 32, 32, 6).fill(actor.upgrade === 'ergonomic' ? 0x557971 : 0x344457)
    g.roundRect(-15, -10, 30, 5, 2).fill(ink)
    if (actor.upgrade === 'ergonomic') g.roundRect(-13, -49, 26, 10, 4).fill(0x557971)
  }
  for (const side of [-1, 1]) {
    const x = side * (5 + stride * 4)
    g.roundRect(x - 4, -22, 8, 20, 3).fill(0x283140)
    g.roundRect(x - 6, -5 + side * stride * 3, 10, 6, 3).fill(ink)
  }
  const y = seated ? -13 : -21 - Math.abs(stride) * 3
  g.poly([-11, y - 24, 9, y - 24, 11, y, -11, y]).fill(suit)
  g.poly([-8, y - 24, 4, y - 24, -3, y - 7]).fill(0xfff7e8)
  g.poly([-5, y - 22, -1, y - 22, -2, y - 10, -4, y - 8, -6, y - 11]).fill(accent)
  g.poly([8, y - 24, 3, y - 13, 7, y - 14, -3, y - 5, 4, y - 24]).fill({ color: 0xffffff, alpha: 0.18 })
  g.circle(5, y - 17, 1.7).fill(0xeace85)
  const gesture = Math.sin((frame * Math.PI) / 4 + style)
  const sip = pose === 'coffee' ? 4 * (1 + gesture) : 0
  for (const side of [-1, 1]) {
    const raised = side === 1 && pose === 'phone'
    const reach = seated ? 6 : 0
    const x = side * 12 - reach + stride * side * 5
    const typing = pose === 'work' || pose === 'overtime'
    const hand =
      y +
      (typing
        ? Math.sin((frame * Math.PI) / 4) * side * 2
        : raised
          ? -32 + gesture
          : pose === 'coffee'
            ? -10 - (side < 0 ? sip : 0)
            : pose === 'meeting'
              ? -10 + gesture * side * 4
              : -1)
    g.moveTo(side * 10, y - 20)
      .lineTo(side * 14, y - 9)
      .lineTo(x, hand)
      .stroke({ color: suit, width: 7, cap: 'round', join: 'round' })
    g.circle(x, hand, 3.6).fill(skin)
  }
  if (pose === 'coffee')
    g.roundRect(-14, y - 19 - sip, 10, 11, 2)
      .fill(0xfff8e4)
      .ellipse(-9, y - 19 - sip, 5, 2)
      .fill(0x603a23)
  const h = y - 34
  const cut = (style + Math.floor(style / 4)) % 4
  if (cut === 2) g.roundRect(-13, h - 10, 26, 26, 8).fill(hair)
  if (cut === 3) g.circle(9, h - 11, 7).fill(hair)
  g.roundRect(-12, h - 10, 23, 23, 9)
    .fill(skin)
    .circle(10, h + 3, 3)
    .fill(skin)
  g.moveTo(-13, h + 1)
    .quadraticCurveTo(-16, h - 15, 0, h - 15)
    .quadraticCurveTo(16, h - 15, 12, h + 3)
    .lineTo(7, h + 3)
    .lineTo(4, h - 6)
    .quadraticCurveTo(-6, h + (cut === 1 ? -8 : 1), -13, h - 4)
    .fill(hair)
  if (cut === 0) g.ellipse(-5, h - 12, 9, 5).fill(hair)
  for (const x of [-8, 1]) {
    g.ellipse(x, h + 3, 1.3, 1.8).fill(ink)
    if (style % 3 === 1) g.roundRect(x - 4, h, 8, 6, 2).stroke({ color: ink, width: 1 })
  }
  g.moveTo(-6, h + 8)
    .quadraticCurveTo(-4, h + 10, -2, h + 8)
    .stroke({ color: 0x955e50, width: 1 })
  if (pose === 'phone') g.roundRect(7, h - 3 + gesture, 6, 14, 2).fill(ink)
}

export function activityIcon(g: Graphics, pose: Actor['pose']) {
  g.clear()
  const colors = { phone: 0x246960, meeting: 0x355780, coffee: 0x85543a, overtime: 0x893f3d }
  if (!(pose in colors)) return
  const stroke = { color: 0xfff7df, width: 2.2 }
  g.circle(0, 0, 13)
    .fill(colors[pose as keyof typeof colors])
    .stroke(stroke)
  if (pose === 'phone') {
    g.moveTo(-6, -6)
      .quadraticCurveTo(-6, 4, 6, 6)
      .stroke({ ...stroke, width: 3 })
    g.roundRect(-8, -8, 6, 7, 2).roundRect(2, 2, 7, 6, 2).fill(stroke.color)
  } else if (pose === 'coffee') {
    g.circle(5, 1, 3).stroke(stroke)
    g.roundRect(-6, -2, 11, 8, 2).fill(stroke.color)
    for (const x of [-3, 1]) g.moveTo(x, -4).lineTo(x, -8).stroke(stroke)
  } else if (pose === 'meeting') {
    for (const x of [-4, 4])
      g.circle(x, -4, 3)
        .roundRect(x - 3.5, 0, 7, 6, 2)
        .fill(stroke.color)
  } else {
    g.circle(0, 0, 8).stroke(stroke).moveTo(0, -5).lineTo(0, 0).lineTo(4, 2).stroke(stroke)
  }
}
