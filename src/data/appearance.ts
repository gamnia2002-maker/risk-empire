import { createRng, derivedSeed } from '../engine/rng'

export const APPEARANCE_COUNTS = {
  hairstyles: 16, hairColors: 8, skinTones: 8, outfits: 8, colorways: 16, eyewear: 6, accessories: 8,
} as const

export const HAIRSTYLES = ['crop', 'sidePart', 'bob', 'bun', 'waves', 'buzz', 'braids', 'ponytail',
  'quiff', 'pixie', 'curls', 'bald', 'undercut', 'fringe', 'long', 'twists'] as const
export const HAIR_COLORS = [0x211c20, 0x382622, 0x57362a, 0x84543b, 0xb46a42, 0xdcb373, 0x77737a, 0xded9d3] as const
export const SKIN_TONES = [0xffe2ce, 0xf6cdad, 0xe9b48a, 0xd99b73, 0xb77c56, 0x955c42, 0x744433, 0x502d25] as const
export const OUTFITS = ['suit', 'vest', 'blazer', 'cardigan', 'shirt', 'polo', 'sweater', 'turtleneck'] as const
export const COLORWAYS = [0x283b59, 0x415677, 0x406e85, 0x42716f, 0x315343, 0x728358, 0x927855, 0xb58a42,
  0xa45b3f, 0x873e45, 0x934d6e, 0x694e78, 0x524e70, 0x414550, 0x747987, 0xb9afa1] as const
export const EYEWEAR = ['none', 'round', 'square', 'rimless', 'oval', 'catEye'] as const
export const ACCESSORIES = ['none', 'tie', 'scarf', 'pin', 'bowTie', 'lanyard', 'earrings', 'headset'] as const

// Stable palette indices shared by all four views. Never consume the simulation stream.
export interface EmployeeAppearance {
  hairstyle: number
  hairColor: number
  skinTone: number
  outfit: number
  colorway: number
  eyewear: number
  accessory: number
}

export function getEmployeeAppearance(employeeId: string, seed: number): EmployeeAppearance {
  const rng = createRng(derivedSeed(`appearance:${seed}:${employeeId}`))
  const pick = (options: readonly unknown[]) => Math.floor(rng.next() * options.length)
  return {
    hairstyle: pick(HAIRSTYLES), hairColor: pick(HAIR_COLORS), skinTone: pick(SKIN_TONES),
    outfit: pick(OUTFITS), colorway: pick(COLORWAYS), eyewear: pick(EYEWEAR), accessory: pick(ACCESSORIES),
  }
}
