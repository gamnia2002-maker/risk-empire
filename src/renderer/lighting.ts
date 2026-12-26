import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { project } from './isometric'
import type { OfficeGrid } from './officeGrid'
import type { Daylight } from './daylight'

function lightTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, '#ffffffa8')
  gradient.addColorStop(0.45, '#ffffff55')
  gradient.addColorStop(1, '#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return Texture.from(canvas, true)
}

export function lighting(world: Container, base: Container, shell: Container, grid: OfficeGrid) {
  const sun = base.addChild(new Graphics())
  const pools = base.addChild(new Container())
  const skyline = pools.addChild(new Graphics())
  const texture = lightTexture()
  pools.once('destroyed', () => texture.destroy(true))
  function halo(layer: Container, x: number, y: number, width: number, height: number, tint: number) {
    const glow = layer.addChild(new Sprite(texture))
    glow.anchor.set(0.5)
    glow.position.set(x, y)
    glow.setSize(width * 2, height * 2)
    glow.tint = tint
  }
  const lamps = world.addChild(new Container())
  const bulbs = lamps.addChild(new Graphics())
  lamps.zIndex = 100
  for (let i = 0; i < 13; i++) {
    if (!(i % 4)) continue
    const x = i * 48 + 24,
      y = x / 2 - 24
    sun
      .poly([x - 21, y - 31, x + 21, y - 10, x - 144, y + 112, x - 186, y + 91])
      .fill({ color: 0xffe69c, alpha: 0.29 })
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const dx = j * 10 - 18
        for (let k = 0; k < 2; k++) {
          if ((i + j + k) % 3) skyline.rect(side * (x + dx) - 2, y - 29 + dx / 2 - k * 6, 4, 3).fill(0xffdc91)
        }
      }
    }
  }
  for (const seat of grid.seats) {
    const { x, y } = project(seat)
    halo(pools, x, y, 108, 53, 0xffbb62)
    halo(lamps, x - 15, y - 39, 45, 24, 0xffbe57)
    halo(lamps, x - 23, y - 63, 23, 23, 0xffd277)
    bulbs.ellipse(x - 23, y - 63, 7, 3).fill(0xfff6be)
  }
  let night = 0,
    warm = 0
  return (mode: Daylight, dt: number, instant: boolean) => {
    const settled =
      instant ||
      (Math.abs(Number(mode === 'night') - night) < 0.004 &&
        Math.abs(Number(mode === 'afternoon') - warm) < 0.004)
    const blend = settled ? 1 : 1 - Math.exp(-dt * 5)
    night += (Number(mode === 'night') - night) * blend
    warm += (Number(mode === 'afternoon') - warm) * blend
    const cool = 1 - night - warm
    const channel = (a: number, b: number, c: number) => Math.round(a * cool + b * warm + c * night)
    shell.tint = (channel(230, 255, 77) << 16) | (channel(244, 222, 104) << 8) | channel(255, 180, 151)
    sun.visible = warm > 0
    pools.visible = lamps.visible = night > 0
    sun.alpha = warm
    pools.alpha = lamps.alpha = night
    return settled
  }
}
