import { create } from 'zustand'
import { en } from './en'
import * as zh from './zh-TW'
import { balance } from '../data/balance'
import type { EventTemplateId } from '../engine/types'

export type Locale = 'zh-TW' | 'en'
function preference() {
  const query = new URLSearchParams(globalThis.location?.search).get('lang')
  if (query === 'en' || query === 'zh-TW') return query
  try {
    const saved = localStorage.getItem('lang')
    if (saved === 'en' || saved === 'zh-TW') return saved
  } catch {
    /* Storage may be disabled. */
  }
}
export const useLocale = create<{ locale: Locale }>(() => ({ locale: preference() ?? 'zh-TW' }))
export const locale = () => useLocale.getState().locale
export function setLocale(value: Locale) {
  useLocale.setState({ locale: value })
  try {
    localStorage.setItem('lang', value)
  } catch {
    /* Keep session preference. */
  }
  if (typeof document === 'undefined') return
  document.documentElement.lang = value
  document.title = brandTitle()
  const url = new URL(location.href)
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', value)
    history.replaceState(history.state, '', url)
  }
}
export function copy(zhTW: string, english: string) {
  return locale() === 'en' ? english : zhTW
}
export function tr(key: string): string {
  return locale() === 'en' && Object.hasOwn(en, key) ? en[key as keyof typeof en] : key
}
export function loadLocale(saved: Locale = 'zh-TW') {
  setLocale(preference() ?? saved)
}
if (typeof document !== 'undefined') {
  document.documentElement.lang = locale()
  document.title = brandTitle()
}
export {
  attributes,
  categories,
  departments,
  departmentIds,
  industryNames,
  lines,
  tasks,
  titles,
  traits,
  equipment,
} from './zh-TW'
export const eventName = (id: EventTemplateId) => tr(zh.eventName(id))
export const money = (n: number) => copy(zh.money(n), 'NT$' + n.toLocaleString('en-US'))
export function date(day: number) {
  const d = Math.max(0, day - 1),
    { daysPerYear: y, daysPerMonth: m } = balance.time
  return copy(zh.date(day), `Y${1 + Math.floor(d / y)} M${1 + Math.floor((d % y) / m)} D${1 + (d % m)}`)
}
export const person = zh.person
/** 官方顯示名稱：繁中為 RISK HOUSE｜風險事務所，英文為 RISK HOUSE。 */
export function brandTitle() {
  return locale() === 'en' ? 'RISK HOUSE' : 'RISK HOUSE｜風險事務所'
}
const defaultCompanyNames = new Set(['風險事務所', 'RISK HOUSE', '風險帝國', 'Risk Empire'])
export function company(name: string) {
  // 舊版預設公司名稱（風險帝國／Risk Empire）僅在顯示時換成新名稱，不改寫存檔內容。
  return defaultCompanyNames.has(name) ? tr('風險事務所') : name
}

export function days(value: number) {
  return Number.isFinite(value) ? value + copy(' 天', 'd') : tr('充裕')
}
