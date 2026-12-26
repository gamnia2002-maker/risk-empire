import { create } from 'zustand'
import { en } from './en'
import * as zh from './zh-TW'
import { balance } from '../data/balance'
import { surnames, givenNames } from '../data/employees'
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
  document.title = tr('風險帝國')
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
  document.title = tr('風險帝國')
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
const family = 'Lin Chen Wang Lee Chang Huang Wu Tsai Yang Hsu Cheng Hsieh Hung Kuo Tseng Chiu'.split(' ')
const given =
  'Ya-ting Cheng-han Pin-yu Tzu-han Chih-yuan Chia-hao Po-yu Chia-ying Szu-chi Ming-che Yu-hsuan Yu-an Pei-shan Yi-chun Wei-ting Kuan-lin'.split(
    ' ',
  )
export function person(e: Parameters<typeof zh.person>[0]) {
  const name = zh.person(e)
  if (locale() !== 'en') return name
  const last = family[surnames.indexOf(name[0]!)],
    first = given[givenNames.indexOf(name.slice(1))]
  return first && last ? first + ' ' + last : tr(name)
}
export function company(name: string) {
  return name === '風險帝國' || name === 'Risk Empire' ? tr('風險帝國') : name
}
