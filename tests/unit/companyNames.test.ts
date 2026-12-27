import { expect, test } from 'vitest'
import { brands, identifiers, suffixes } from '../../src/data/companyNames'
import { generateCompanyName, isBlacklisted, normalizeName } from '../../src/engine/clients/nameGenerator'
import { createInitialState } from '../../src/engine/simulation'
import type { Industry } from '../../src/engine/types'
import { validateSave } from '../../src/persistence/validation'

test('100,000 bilingual names in one save are unique, safe and paired', () => {
  expect(brands.length).toBeGreaterThanOrEqual(84)
  expect(Object.values(identifiers).flat().length).toBeGreaterThanOrEqual(42)
  const industries = Object.keys(identifiers) as Industry[]
  const used = new Set<string>()
  const seen = new Set<string>()
  const roots = new Map(brands.map(b => [b.zh, b.en]))
  for (let i = 0; i < 100000; i++) {
    const industry = industries[i % 4]!
    const n = generateCompanyName('stress', String(i), industry, used)
    const [zh, en] = [n.shortNameZh, n.shortNameEn]
    const root = zh.slice(0,3)
    const code = zh.slice(3).match(/^\d*/)?.[0] ?? ''
    if (!identifiers[industry].some(x => zh === root + code + x.zh && en === roots.get(root) + code + ' ' + x.en) ||
      !suffixes.some(x => n.companyNameZh === zh + x.zh && n.companyNameEn === en + ' ' + x.en))
      throw new Error('Unpaired name ' + i)
    const keys = [zh, en, n.companyNameZh, n.companyNameEn]
    if (keys.some(isBlacklisted) || keys.some(k => seen.has(normalizeName(k)))) throw new Error('Unsafe name ' + i)
    keys.forEach(k => seen.add(normalizeName(k)))
  }
  expect(used).toEqual(seen)
}, 60000)

test('guard handles punctuation, aliases, edits, phonetics and synthetic fallback', () => {
  for (const alias of ['T.S.M.C. Co., Ltd.', '台積電股份有限公司', 'Maerzk', 'Mersk', 'AON', 'Fubon', 'Marsh Taiwan'])
    expect(isBlacklisted(alias), alias).toBe(true)
  const used = new Set<string>()
  for (let i = 0; i < 34; i++) {
    const n = generateCompanyName('same', 'same', 'logistics', used)
    if (i >= 32) expect(n.shortNameEn).toMatch(/\d{4}/)
  }
})

test('generated names stay locked on reload, including a locale change', () => {
  const s = createInitialState(55)
  expect(s.clients).toEqual(createInitialState(55).clients)
  s.settings.locale = 'en'
  const save = { ...s, schemaVersion: 6, saveId: 'another', revision: 1, gameVersion: '1.1.0' }
  expect(validateSave(JSON.parse(JSON.stringify(save))).clients).toEqual(s.clients)
})
