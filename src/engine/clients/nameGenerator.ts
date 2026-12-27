import { brands, identifiers, suffixes } from '../../data/companyNames'
import { createRng, derivedSeed } from '../rng'
import type { Client, GameState, Industry } from '../types'

const nameGenerationVersion = 1
export const normalizeName = (name: string) => name.normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{N}]/gu, '').replace(/(?:(?:股份)?有限公司|公司|coltd|limited|ltd|incorporated|inc|corporation|corp|plc)$/u, '')

const phonetic = (s: string) => s.replace(/ph/g, 'f').replace(/[cq]/g, 'k').replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1')
const blacklist = `台積電 臺積電 台灣積體電路製造 TSMC TaiwanSemiconductorManufacturing 聯電 UMC 聯華電子
聯發科 MediaTek 日月光 ASE 力積電 PSMC Samsung 三星 Intel 英特爾 Nvidia 輝達 AMD 超微 Micron 美光 ASML
長榮 Evergreen EMC 陽明 YangMing 萬海 WanHai WHL Maersk 馬士基 MSC CMAcgm COSCO 中遠 DHL FedEx UPS 嘉里 Kerry
台電 臺電 Taipower 中油 CPC 台塑 Formosa 台達電 Delta Orsted 沃旭 Vestas Siemens Tesla Shell BP 台泥 TCC
鴻海 HonHai Foxconn 富士康 廣達 Quanta 和碩 Pegatron 仁寶 Compal 華碩 ASUS 宏碁 Acer Toyota 豐田 Mitsubishi 三菱 Bosch
富邦 Fubon 國泰 Cathay 新光 ShinKong 南山 NanShan 兆豐 Mega 明台 華南 安聯 Allianz AIG AXA Zurich 蘇黎世 Chubb 安達
MunichRe SwissRe 慕尼黑再保 瑞士再保 Marsh 達信 Aon 怡安 WTW WillisTowersWatson 韋萊韜悅 Gallagher GuyCarpenter`
  .split(/\s+/).map(normalizeName).map(key => ({ key, sound: phonetic(key) }))

// Bounded Levenshtein distance <= 1, including insertion and deletion.
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  if (a.length < b.length) return near(b, a)
  let i = 0
  while (i < b.length && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + Number(a.length === b.length))
}

export function isBlacklisted(name: string) {
  const value = normalizeName(name)
  const code = phonetic(value)
  return blacklist.some(({ key, sound }) => value.includes(key) ||
    (value.length >= 4 && key.includes(value)) || (key.length >= 3 && near(value, key)) ||
    (sound.length >= 3 && code === sound))
}

export function generateCompanyName(seed: string | number, id: string, industry: Industry, used: Set<string>) {
  const next = createRng(derivedSeed(JSON.stringify([seed, id, nameGenerationVersion]))).next
  const pick = <T>(pool: T[]) => pool[Math.floor(next() * pool.length)]!
  const root = pick(brands)
  const suffix = pick(suffixes)
  function candidate(brand: typeof root, code = '') {
    const industryName = pick(identifiers[industry])
    const shortNameZh = brand.zh + code + industryName.zh
    const shortNameEn = brand.en + code + ' ' + industryName.en
    const companyNameZh = shortNameZh + suffix.zh
    const companyNameEn = shortNameEn + ' ' + suffix.en
    const keys = [shortNameZh, shortNameEn, companyNameZh, companyNameEn]
    const normalized = keys.map(normalizeName)
    if (normalized.some(k => used.has(k)) || keys.some(isBlacklisted)) return
    normalized.forEach(k => used.add(k))
    return { shortNameZh, shortNameEn, companyNameZh, companyNameEn, name: companyNameZh, nameGenerationVersion }
  }
  for (let i = 0; i < 32; i++) {
    const brand = i ? pick(brands) : root
    if (isBlacklisted(brand.zh) || isBlacklisted(brand.en)) continue
    const result = candidate(brand, i ? String(100 + Math.floor(next() * 900)) : '')
    if (result) return result
  }
  // More distinct codes than reserved keys, even for a fully occupied pool.
  const limit = used.size + 1
  for (let i = 0; i < limit; i++) {
    const result = candidate(brands[0]!, String(1000 + used.size + i))
    if (result) return result
  }
  throw new Error('No safe company name')
}

export const reservedNames = (clients: Client[]) => new Set(clients.flatMap(c =>
  [c.shortNameZh, c.shortNameEn, c.companyNameZh, c.companyNameEn].map(normalizeName)))

export function clientDefaults(s: GameState, id: string, industry: Industry, seed: string | number = s.initialSeed,
  used = reservedNames(s.clients)) {
  const team = s.employees.filter(e => e.employmentStatus === 'active' && e.department === 'CE')
  const primaryOwnerId = team[derivedSeed(id) % team.length]?.id ?? null
  return { ...generateCompanyName(seed, id, industry, used), primaryOwnerId,
    backupOwnerId: null, activeDelegateId: null, monthlyDelegationTrustPenalty: 0,
    handoverStatus: primaryOwnerId ? 'normal' as const : 'needsOwner' as const }
}
