import { Container, Graphics } from 'pixi.js'
import type { Actor } from './controller'
import {
  HAIRSTYLES,
  HAIR_COLORS,
  SKIN_TONES,
  OUTFITS,
  COLORWAYS,
  EYEWEAR,
  ACCESSORIES,
} from '../data/appearance'
import { label, shadow } from './officeArt'
import { zones } from './officeGrid'

const ink = 0x172539,
  ivory = 0xfff7e8,
  gold = 0xeace85

export function departmentBadge(dept: Actor['department'] | 'CEO') {
  const pill = new Container()
  const text = label(dept === 'Operation' ? 'Ops' : dept, 12, dept === 'CEO' ? ink : ivory)
  const width = Math.max(30, Math.ceil(text.width) + 12)
  const color = { CE: 0x715738, RI: 0x385770, Claim: 0x784e4d, Operation: 0x355f58, CEO: gold }[dept]
  pill
    .addChild(new Graphics())
    .roundRect(-width / 2, -9, width, 18, 9)
    .fill(color)
    .stroke({ color: ivory, width: 1, alpha: 0.85 })
  pill.addChild(text)
  return pill
}

export function drawCharacter(g: Graphics, actor: Actor, frame: number) {
  const { style, pose, direction } = actor
  const look = actor.appearance
  const suit = COLORWAYS[look.colorway]!
  const cut = HAIRSTYLES[look.hairstyle]!
  const hair = HAIR_COLORS[look.hairColor]!
  const skin = SKIN_TONES[look.skinTone]!
  const outfit = OUTFITS[look.outfit]!
  const glasses = EYEWEAR[look.eyewear]!
  const accessory = ACCESSORIES[look.accessory]!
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
      .stroke({ color: outfit === 'vest' ? ivory : suit, width: 7, cap: 'round', join: 'round' })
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
  const chest = profile * 6
  const neck = y - 21
  if (outfit === 'turtleneck') g.roundRect(-9, neck - 6, 18, 9, 3).fill(suit)
  else if (outfit === 'sweater') {
    for (const dy of [9, 13]) g.rect(-10, neck + dy, 20, 2).fill(ivory)
  } else if (outfit === 'polo' || outfit === 'shirt') {
    g.roundRect(-10, neck, 20, 4, 2).fill(outfit === 'polo' ? ink : ivory)
    if (!back) for (const dy of [7, 12, 17]) g.circle(chest, neck + dy, 1).fill(ivory)
  } else {
    const trim = outfit === 'blazer' ? gold : outfit === 'cardigan' ? ivory : ink
    if (!back) g.poly([chest - 5, neck, chest + 5, neck, chest, y - 5]).fill(ivory)
    g.moveTo(-9, neck)
      .lineTo(chest, neck + (back ? 5 : 13))
      .lineTo(9, neck)
      .stroke({ color: trim, width: 2 })
    if (outfit === 'cardigan') g.rect(chest - 1, neck + 10, 2, 12).fill(ivory)
  }
  const collar = neck + 4
  if (accessory === 'scarf') {
    g.roundRect(-11, neck, 22, 6, 3).fill(accent)
    g.rect(chest - 4, collar, 5, 10).fill(accent)
  } else if (!back) {
    if (accessory === 'tie')
      g.poly([chest, collar - 2, chest + 3, y - 7, chest, y - 4, chest - 3, y - 7]).fill(accent)
    if (accessory === 'pin') g.circle(chest + (profile > 0 ? -4 : 4), collar + 4, 2).fill(gold)
    if (accessory === 'bowTie')
      for (const side of [-1, 1])
        g.poly([chest, collar, chest + side * 5, collar - 3, chest + side * 5, collar + 3]).fill(accent)
    if (accessory === 'lanyard') {
      g.moveTo(-6, neck)
        .lineTo(chest, y - 9)
        .lineTo(6, neck)
        .stroke({ color: gold, width: 1.5 })
      g.roundRect(chest - 3, y - 10, 6, 7, 1).fill(ivory)
    }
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
  const long = cut === 'long' || cut === 'waves' || cut === 'bob'
  const length = cut === 'long' ? 37 : cut === 'waves' ? 32 : 26
  if (long) g.roundRect(-14, h - 11, 28, length, 8).fill(hair)
  const rear = -profile * 11
  if (cut === 'ponytail') g.ellipse(rear || 9, h + 5, 7, 16).fill(hair)
  g.roundRect(-12, h - 11, 24, 24, 9).fill(skin)
  if (cut !== 'bald') {
    const short = cut === 'buzz' || cut === 'undercut'
    const top = cut === 'buzz' ? -12 : -15
    const fringe = cut === 'fringe' ? 1 : short ? -5 : -2
    g.roundRect(-13, h + top, 26, back ? (long ? length : short ? 19 : 24) : fringe - top, 7).fill(hair)
    if (profile) g.roundRect(profile < 0 ? 1 : -13, h - 10, 12, long ? length : short ? 10 : 16, 5).fill(hair)
    if (cut === 'bun') g.circle(rear * 0.75, h - 15, 7).fill(hair)
    if (cut === 'quiff') g.ellipse(profile * 6, h - 14, 10, 6).fill(hair)
    if (cut === 'pixie' || cut === 'sidePart') {
      const part = profile ? profile * 6 : back ? -5 : 5
      g.poly([-13, h - 6, part, h - 13, 13, h - 6, part, h - 7, cut === 'pixie' ? -7 : -13, h + 2]).fill(hair)
      g.moveTo(part, h - 13)
        .lineTo(part - 6, h - 7)
        .stroke({ color: ivory, alpha: 0.32, width: 1.5 })
    }
    if (cut === 'curls' || cut === 'waves' || cut === 'twists') {
      for (let i = -2; i <= 2; i++) g.circle(i * 5, h - 13 + i * i, cut === 'curls' ? 5 : 3.5).fill(hair)
      if (cut === 'waves') for (const side of [-1, 1]) g.ellipse(side * 12, h + 7, 4, 10).fill(hair)
    }
    if (cut === 'braids' || cut === 'twists') {
      for (const x of profile ? [rear] : [-11, 11])
        for (let i = 0; i < (cut === 'braids' ? 7 : 4); i++)
          g.circle(x + (i % 2), h - 3 + i * 4, 3.5).fill(hair)
    }
    if (cut === 'undercut') g.ellipse(0, h - 13, 12, 5).fill(hair)
    if (cut === 'sidePart')
      g.moveTo(profile * 6 + 2, h - 11)
        .quadraticCurveTo(-3, h - 3, -12, h - 3)
        .stroke({ color: ivory, alpha: 0.24, width: 1.6 })
    if (cut === 'pixie')
      for (const x of [-8, -2, 4]) g.poly([x - 4, h - 8, x + 5, h - 17, x + 3, h - 5]).fill(hair)
    if (cut === 'crop' || cut === 'bob' || cut === 'long')
      g.moveTo(-9, h - 9)
        .quadraticCurveTo(-4, h - 14, 3, h - 12)
        .stroke({ color: ivory, alpha: 0.19, width: 2 })
    if (cut === 'fringe') for (let x = -9; x <= 9; x += 6) g.roundRect(x - 3, h - 7, 6, 8, 2).fill(hair)
  }
  for (const x of profile ? [-profile * 4] : [-11, 11]) {
    g.circle(x, h + 4, 2.8).fill(skin)
    if (accessory === 'earrings') g.circle(x, h + 7, 1.9).fill(gold)
    if (accessory === 'headset')
      g.circle(x, h + 3, 4)
        .fill(ink)
        .circle(x, h + 3, 2)
        .fill(gold)
  }
  if (accessory === 'headset')
    g.moveTo(-13, h)
      .arc(0, h, 13, Math.PI, 2 * Math.PI)
      .stroke({ color: ink, width: 2 })
  if (!back) {
    if (profile) g.circle(profile * 11, h + 5, 2).fill(skin)
    const rim = { color: glasses === 'rimless' ? 0xb9c5ce : ink, width: 1.2 }
    if (glasses !== 'none')
      g.moveTo(profile ? -profile * 4 : -2, h + 3)
        .lineTo(profile ? profile * 5 : 2, h + 3)
        .stroke(rim)
    for (const x of profile ? [profile * 7] : [-5, 5]) {
      g.ellipse(x, h + 3, 1.4, 1.8).fill(ink)
      if (glasses === 'round') g.circle(x, h + 3, 4).stroke(rim)
      if (glasses === 'oval') g.ellipse(x, h + 3, 4.5, 2.7).stroke(rim)
      if (glasses === 'square' || glasses === 'rimless') g.roundRect(x - 4, h, 8, 6, 1).stroke(rim)
      if (glasses === 'catEye')
        g.poly([
          x - Math.sign(x) * 4,
          h,
          x + Math.sign(x) * 5,
          h - 2,
          x + Math.sign(x) * 3,
          h + 6,
          x - Math.sign(x) * 3,
          h + 6,
        ]).stroke(rim)
    }
    const lip = profile * 7
    g.moveTo(lip - 2, h + 8)
      .quadraticCurveTo(lip, h + 10, lip + 2, h + 8)
      .stroke({ color: 0x955e50, width: 1 })
  }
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
