import { firstNames, lastNames } from '../../data/employeeNames'
import { derivedSeed } from '../rng'

export const englishName = (name: string) => typeof name === 'string' && /^[\p{Script=Latin}][\p{Script=Latin} .'-]*$/u.test(name)

export function employeeName(id: string, initialSeed: number, used: Set<string>) {
  const start = derivedSeed(`employee:${initialSeed}:${id}`)
  const size = firstNames.length * lastNames.length
  for (let offset = 0; offset < size; offset++) {
    const index = (start + offset) % size
    const name = firstNames[Math.floor(index / lastNames.length)] + ' ' + lastNames[index % lastNames.length]
    if (!used.has(name)) {
      used.add(name)
      return name
    }
  }
  throw new Error('Employee name pool exhausted')
}
