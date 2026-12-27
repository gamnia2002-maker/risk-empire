import { eventDescription } from '../i18n/eventDescriptions'
import { useEffect, useRef } from 'react'
import { events, type EffectSpec } from '../data/events'
import type { EventOptionId, GameState, PendingEvent } from '../engine/types'
import { tr, date, departments, eventName, person } from '../i18n'
import { dispatch } from '../state/gameStore'
import { useUI } from '../state/uiStore'
import { clientName } from './Business'

const labels = () => ({
  CASH: tr('現金'),
  REP: tr('聲譽'),
  RISK: tr('營運風險'),
  MKT: tr('市場關係'),
  CULT: tr('企業文化'),
  TR: tr('客戶信任'),
  MOR: tr('士氣'),
  FAT: tr('疲勞'),
  WU: tr('工作量'),
  PP: tr('成功率'),
  quality: tr('品質'),
  delayDays: tr('延後天數'),
  restDays: tr('休息天數'),
  recheckDays: tr('重新評估天數'),
  salaryBps: tr('薪資'),
  revenueBps: tr('經紀收入'),
  agreedFee: tr('約定顧問費'),
})
function consequence([code, low, high, target]: EffectSpec) {
  const prefix =
    target && target in departments
      ? tr(departments[target as keyof typeof departments])
      : target === 'otherCE'
        ? tr('其他業務')
        : target === 'consulting'
          ? tr('顧問')
          : target === 'deadline'
            ? tr('期限')
            : ''
  const pct = code === 'salaryBps' || code === 'revenueBps'
  const format = (n: number) => (n > 0 ? '+' : '') + (pct ? n / 100 : n).toLocaleString('zh-TW')
  return (
    (prefix ? prefix + ' ' : '') +
    labels()[code] +
    ' ' +
    format(low) +
    (high !== undefined && high !== low ? ' ' + tr('至') + ' ' + format(high) : '') +
    (pct ? '%' : code === 'PP' ? ' ' + tr('個百分點') : '')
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
      <div className="eyebrow">
        {e.major
          ? tr('重大理賠 ・ 營運暫停')
          : tr('待決事件 ・') + ' ' + date(s.gameDay) + ' · ' + tr('暫停')}
      </div>
      <h2 id="decision">{eventName(e.templateId)}</h2>
      <p>{eventDescription(e.templateId)}</p>
      <p>{[client && clientName(client), ...team.map(person)].filter(Boolean).join(tr('、'))}</p>
      {e.dueDay !== null && (
        <p>
          {tr('若延後處理，將於')}
          {date(e.dueDay)}
          {tr('採用方案 B。')}
        </p>
      )}
      {(Object.keys(options) as EventOptionId[]).map((id) => {
        const choice = options[id]!
        return (
          <button
            className="option"
            key={id}
            onClick={() =>
              dispatch({ type: 'resolveEvent', eventInstanceId: e.eventInstanceId, optionId: id })
            }
          >
            <b>{id}</b>
            <span>
              {tr(choice.label)}
              <small>{choice.effects.map(consequence).join(tr('、')) || tr('沒有額外影響')}</small>
            </span>
          </button>
        )
      })}
      {!e.major && (
        <button className="quiet" onClick={later}>
          {tr('稍後處理')}
        </button>
      )}
      {toast && <p role="status">{toast()}</p>}
    </dialog>
  )
}
export function Events({ game: s }: { game: GameState }) {
  return (
    <>
      <h3>
        {tr('待決事件 ·')} {s.events.pending.length}
      </h3>
      {!s.events.pending.length && <p>{tr('目前沒有待決事件。')}</p>}
      {s.events.pending.map((e) => (
        <button
          key={e.eventInstanceId}
          className="link"
          onClick={() => useUI.setState({ decision: e.eventInstanceId })}
        >
          {eventName(e.templateId)}　{tr('查看方案')}
        </button>
      ))}
      <h3>{tr('決策紀錄')}</h3>
      {!s.events.history.length && <p>{tr('事件處理完畢後，決策會記錄在這裡。')}</p>}
      {s.events.history
        .slice()
        .reverse()
        .map((e) => (
          <article key={e.eventInstanceId}>
            <small>{date(e.resolvedDay)}</small>
            <strong>{eventName(e.templateId)}</strong>
            <p>
              {e.selectedOptionId} ・ {tr(events[e.templateId].options[e.selectedOptionId]!.label)}
            </p>
            <small>
              {e.resolvedEffects.map(({ code, delta }) => consequence([code, delta])).join(tr('、')) ||
                tr('沒有額外影響')}
            </small>
          </article>
        ))}
    </>
  )
}
