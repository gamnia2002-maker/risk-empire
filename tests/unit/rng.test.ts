import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { createRng } from '../../src/engine/rng'

test('Mulberry32 reproduces known output and keeps streams independent', () => {
  const a = createRng(1)
  const b = createRng(1)
  expect(a.next()).toBe(0.6270739405881613)
  expect(b.state).toBe(1)
  b.next()
  for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next())
  expect(createRng(0).next()).not.toBe(createRng(1).next())
})

test.each([0, 12345, 0xffff_ffff])('JSON resume preserves every draw for seed %i', seed => {
  const rng = createRng(seed)
  for (let i = 0; i < 37; i++) rng.next()
  const restored = createRng(JSON.parse(JSON.stringify({ rngState: rng.state })).rngState)
  for (let i = 0; i < 100; i++) {
    const value = restored.next()
    expect(value).toBe(rng.next())
    expect(value).toBeGreaterThanOrEqual(0)
    expect(value).toBeLessThan(1)
  }
})

test('invalid state is rejected instead of silently changing the stream', () => {
  for (const seed of [-1, 2 ** 32, 1.1, Infinity, NaN]) expect(() => createRng(seed)).toThrow(RangeError)
})

test('engine and static data stay independent of platform and UI modules', () => {
  for (const root of ['src/engine', 'src/data']) {
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(file)) continue
      const source = readFileSync(join(root, file), 'utf8')
      expect(source, file).not.toMatch(/\b(?:window|document|navigator|indexedDB|localStorage|Date|performance)\b|Math\.random/)
      for (const [, path] of source.matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
        expect(path, file).toMatch(/^\./)
        expect(join(root, file, '..', path!), file).toMatch(/^src[\\/](engine|data)[\\/]/)
      }
    }
  }
})
