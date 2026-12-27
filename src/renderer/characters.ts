import { Graphics } from 'pixi.js'
import type { Actor } from './controller'
import { shadow } from './officeArt'
import { zones } from './officeGrid'

const ink = 0x172539,
  ivory = 0xfff7e8,
  gold = 0xeace85

export function drawCharacter(g: Graphics, actor: Actor, frame: number) {
  const { style, pose, direction } = actor
  const suit = [0x283950, 0x445562, 0x7c4950, 0x335657, 0x534d5d][style % 5]!
  const cut = (style + Math.floor(style / 4)) % 4
  const hair = [0x2c2526, 0x51392d, 0x312124, 0x754533][cut]!
  const skin = [0xf0bc94, 0xd79c74, 0xf4c59e][style % 3]!
  const accent = zones.find((z) => z.department === actor.department)!.accent
  const profile = direction === 'left' ? -1 : direction === 'right' ? 1 : 0
  const back = direction === 'back'
  const walking = pose === 'walking'
  const seated = !walking && pose !== 'coffee' && pose !== 'meeting'
  const phase = (frame * Math.PI) / 4
  const gesture = Math.sin(phase + style)
  const stride = walking ? Math.sin(phase) : 0
  const y = seated ? -13 + gesture * 0.65 : -21 - Math.abs(stride) * 2
  const h = y - 34
  g.clear()
  shadow(g, 18)
  if (seated) {
    g.roundRect(-16, -40, 32, 32, 6).fill(actor.upgrade === 'ergonomic' ? 0x557971 : 0x344457)
    g.roundRect(-15, -10, 30, 5, 2).fill(ink)
    if (actor.upgrade === 'ergonomic') g.roundRect(-13, -49, 26, 10, 4).fill(0x557971)
  }
  // Separate feet, far sleeve, jacket, head and near sleeve in depth order.
  for (const side of [-1, 1]) {
    const step = side * stride
    const x = profile ? profile * (step * 9 + (seated ? 7 : 0)) + side * 2 : side * 5
    const foot = -4 + (profile ? side * 2 - Math.abs(step) * 2 : step * (back ? -5 : 5))
    g.moveTo(side * 4, y - 2)
      .lineTo(x, foot)
      .stroke({ color: side < 0 ? ink : 0x344053, width: 8 })
    g.roundRect(x - 5 + profile * 2, foot - 2, 11, 6, 3).fill(ink)
  }
  function sleeve(side: number) {
    const phone = pose === 'phone' && side === 1
    const typing = pose === 'work' || pose === 'overtime'
    const shoulder = profile ? side * 5 : side * 10
    const reach = seated ? 14 : 4 - side * stride * 10
    const x = phone
      ? profile
        ? -profile * 4
        : 11
      : profile
        ? shoulder + profile * reach
        : side * 13 - stride * 3
    const hand =
      y +
      (phone
        ? -32 + gesture
        : typing
          ? side * Math.sin(phase) * 2 - 4
          : pose === 'coffee' || pose === 'meeting'
            ? -11 + gesture * side * 4
            : -2 - side * stride * 3)
    g.moveTo(shoulder, y - 19)
      .lineTo(shoulder + side * 3, y - 9)
      .lineTo(x, hand)
      .stroke({ color: suit, width: 7, cap: 'round', join: 'round' })
    g.circle(x, hand, 3.5).fill(skin)
    if (phone)
      g.roundRect(x - 3, hand - 8, 6, 14, 2)
        .fill(ink)
        .circle(x, hand - 5, 1)
        .fill(gold)
    if (pose === 'coffee' && side === 1)
      g.roundRect(x - 5, hand - 9, 10, 11, 2)
        .fill(ivory)
        .ellipse(x, hand - 9, 5, 2)
        .fill(0x603a23)
  }
  sleeve(-1)
  g.roundRect(-10, y - 24, 20, 25, 4).fill(suit)
  if (back) {
    g.poly([-9, y - 21, 0, y - 16, 9, y - 21, 6, y - 25, -6, y - 25]).fill(ink)
    g.moveTo(0, y - 16)
      .lineTo(0, y)
      .stroke({ color: ink, width: 1 })
  } else {
    const lapel = profile * 6
    g.poly([lapel - 5, y - 24, lapel + 5, y - 24, lapel, y - 6]).fill(ivory)
    g.poly([lapel - 2, y - 22, lapel + 2, y - 22, lapel + 2, y - 12, lapel, y - 9, lapel - 2, y - 12]).fill(
      accent,
    )
    if (profile !== 1) g.roundRect(profile ? -6 : 4, y - 17, 5, 3, 1).fill(gold)
  }
  if (seated && pose !== 'phone' && pose !== 'idle') {
    const edge = profile * 21
    g.poly([
      edge,
      y - 16,
      edge + profile * 3,
      y - 16,
      edge,
      y,
      edge - profile * 16,
      y,
      edge - profile * 16,
      y - 2,
      edge - profile * 2,
      y - 2,
    ]).fill(0x82919a)
  }
  g.roundRect(-12, h - 10, 24, 23, 9).fill(skin)
  if (back) {
    g.roundRect(-13, h - 15, 26, cut === 2 ? 32 : 25, 10).fill(hair)
    g.moveTo(-8, h - 8)
      .quadraticCurveTo(0, h - 14, 9, h - 6)
      .stroke({ color: ivory, alpha: 0.17, width: 2 })
  } else {
    const part = direction === 'right' ? -5 : direction === 'left' ? 2 : 5
    g.moveTo(-13, h)
      .quadraticCurveTo(-15, h - 16, 0, h - 15)
      .quadraticCurveTo(15, h - 15, 13, h)
      .lineTo(part, h - 7)
      .quadraticCurveTo(part - 3, h, -13, h)
      .fill(hair)
    if (profile) {
      g.roundRect(profile < 0 ? 1 : -13, h - 9, 12, cut === 2 ? 25 : 16, 5).fill(hair)
      g.circle(-profile * 3, h + 4, 3)
        .fill(skin)
        .circle(profile * 11, h + 5, 2)
        .fill(skin)
    }
    for (const x of profile ? [profile * 7] : [-5, 5]) {
      g.ellipse(x, h + 3, 1.4, 1.8).fill(ink)
      if (style % 3 === 1) g.roundRect(x - 4, h, 8, 6, 2).stroke({ color: ink, width: 1 })
    }
    const lip = profile * 7
    g.moveTo(lip - 2, h + 8)
      .quadraticCurveTo(lip, h + 10, lip + 2, h + 8)
      .stroke({ color: 0x955e50, width: 1 })
  }
  if (cut === 3) g.circle(profile === 1 ? -10 : 9, h - 11, 7).fill(hair)
  if (cut === 0) g.ellipse(-5, h - 12, 9, 5).fill(hair)
  sleeve(1)
}

export function moodIcon(g: Graphics, mood: Actor['mood'] | 'away') {
  const colors = {
    resignation_risk: 0x853e38,
    burnout: 0x9e4936,
    salary_unhappy: 0x79572e,
    frustrated: 0x935539,
    tired: 0x625679,
    focused: 0x315777,
    happy: 0x246960,
    calm: 0x3b6266,
    away: 0x21354d,
  }
  const stroke = { color: ivory, width: 1.8, cap: 'round' as const, join: 'round' as const }
  g.clear().circle(0, 0, 12).fill(colors[mood]).stroke({ color: gold, width: 1.3 })
  switch (mood) {
    case 'away':
      g.roundRect(-6, -5, 12, 11, 2)
        .moveTo(-6, -1)
        .lineTo(6, -1)
        .moveTo(-3, -7)
        .lineTo(-3, -4)
        .moveTo(3, -7)
        .lineTo(3, -4)
        .stroke(stroke)
      break
    case 'resignation_risk':
      g.moveTo(0, -6)
        .lineTo(0, 1)
        .stroke({ ...stroke, width: 3 })
        .circle(0, 5, 1.6)
        .fill(ivory)
      break
    case 'burnout':
      g.moveTo(-2, -7)
        .quadraticCurveTo(0, -2, -5, 0)
        .bezierCurveTo(-8, 9, 8, 9, 5, -1)
        .lineTo(3, 1)
        .quadraticCurveTo(4, -5, -2, -7)
        .fill(ivory)
      break
    case 'salary_unhappy':
      g.circle(0, 0, 7)
        .moveTo(-3, -3)
        .lineTo(0, 0)
        .lineTo(3, -3)
        .moveTo(0, 0)
        .lineTo(0, 4)
        .moveTo(-3, 1)
        .lineTo(3, 1)
        .stroke(stroke)
      break
    case 'frustrated':
      g.moveTo(-7, 1).lineTo(-3, -4).lineTo(0, 4).lineTo(3, -4).lineTo(7, 1).stroke(stroke)
      break
    case 'tired':
      g.moveTo(-5, -5).lineTo(5, -5).lineTo(-5, 5).lineTo(5, 5).stroke(stroke)
      break
    case 'focused':
      g.circle(0, 0, 6).stroke(stroke).circle(0, 0, 2.5).fill(ivory)
      break
    case 'happy':
      g.circle(-4, -3, 1.3)
        .circle(4, -3, 1.3)
        .fill(ivory)
        .moveTo(-5, 1)
        .quadraticCurveTo(0, 8, 5, 1)
        .stroke(stroke)
      break
    case 'calm':
      g.moveTo(-6, 0).lineTo(-2, 4).lineTo(6, -4).stroke(stroke)
  }
}
