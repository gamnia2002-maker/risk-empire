import { useEffect, useRef } from 'react'
import { events, type EffectSpec } from '../data/events'
import type { EventOptionId, GameState, PendingEvent } from '../engine/types'
import { date, departments, eventName, person } from '../i18n/zh-TW'
import { dispatch } from '../state/gameStore'
import { useUI } from '../state/uiStore'
import { clientName } from './Business'

const labels = {
  CASH: '現金',
  REP: '聲譽',
  RISK: '營運風險',
  MKT: '市場關係',
  CULT: '企業文化',
  TR: '客戶信任',
  MOR: '士氣',
  FAT: '疲勞',
  WU: '工作量',
  PP: '成功率',
  quality: '品質',
  delayDays: '延後天數',
  restDays: '休息天數',
  recheckDays: '重新評估天數',
  salaryBps: '薪資',
  revenueBps: '經紀收入',
  agreedFee: '約定顧問費',
}
function consequence([code, low, high, target]: EffectSpec) {
  const prefix =
    target && target in departments
      ? departments[target as keyof typeof departments]
      : target === 'otherCE'
        ? '其他業務'
        : target === 'consulting'
          ? '顧問'
          : target === 'deadline'
            ? '期限'
            : ''
  const pct = code === 'salaryBps' || code === 'revenueBps'
  const format = (n: number) => (n > 0 ? '+' : '') + (pct ? n / 100 : n).toLocaleString('zh-TW')
  return (
    prefix +
    labels[code] +
    ' ' +
    format(low) +
    (high !== undefined && high !== low ? ' 至 ' + format(high) : '') +
    (pct ? '%' : code === 'PP' ? ' 個百分點' : '')
  )
}
export function Decision({ event: e, game: s }: { event: PendingEvent; game: GameState }) {
  const toast = useUI((s) => s.toast)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  const client = s.clients.find((c) => c.id === e.targetClientId)
  const team = s.employees.filter((x) => e.targetEmployeeIds.includes(x.id))
  const later = () => useUI.setState({ decision: null })
  const options = events[e.templateId].options
  return (
    <dialog
      ref={ref}
      aria-labelledby="decision"
      onCancel={(ev) => {
        ev.preventDefault()
        if (!e.major) later()
      }}
    >
      <div className="eyebrow">{e.major ? '重大理賠 ・ 營運暫停' : '待決事件 ・ ' + date(s.gameDay)}</div>
      <h2 id="decision">{eventName(e.templateId)}</h2>
      <p>{[client && clientName(client), ...team.map(person)].filter(Boolean).join('、')}</p>
      {e.dueDay !== null && <p>若延後處理，將於{date(e.dueDay)}採用方案 B。</p>}
      {(Object.keys(options) as EventOptionId[]).map((id) => {
        const choice = options[id]!
        return (
          <button
            className="option"
            key={id}
            onClick={() => dispatch({ type: 'resolveEvent', eventInstanceId: e.eventInstanceId, optionId: id })}
          >
            <b>{id}</b>
            <span>
              {choice.label}
              <small>{choice.effects.map(consequence).join('、') || '沒有額外影響'}</small>
            </span>
          </button>
        )
      })}
      {!e.major && (
        <button className="quiet" onClick={later}>
          稍後處理
        </button>
      )}
      {toast && <p role="status">{toast}</p>}
    </dialog>
  )
}
export function Events({ game: s }: { game: GameState }) {
  return (
    <>
      <h3>待決事件 · {s.events.pending.length}</h3>
      {!s.events.pending.length && <p>目前沒有待決事件。</p>}
      {s.events.pending.map((e) => (
        <button
          key={e.eventInstanceId}
          className="link"
          onClick={() => useUI.setState({ decision: e.eventInstanceId })}
        >
          {eventName(e.templateId)}　查看方案
        </button>
      ))}
      <h3>決策紀錄</h3>
      {!s.events.history.length && <p>事件處理完畢後，決策會記錄在這裡。</p>}
      {s.events.history
        .slice()
        .reverse()
        .map((e) => (
          <article key={e.eventInstanceId}>
            <small>{date(e.resolvedDay)}</small>
            <strong>{eventName(e.templateId)}</strong>
            <p>
              {e.selectedOptionId} ・ {events[e.templateId].options[e.selectedOptionId]?.label}
            </p>
          </article>
        ))}
    </>
  )
}
