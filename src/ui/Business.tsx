import { bonusPolicies, type BonusPolicy } from '../data/career'
import { evaluateCompanyLevel } from '../engine/employees/career'
import { useState } from 'react'
import { brokerage } from '../state/gameStore'
import { notify } from '../state/uiStore'
import { renewalLabels, negotiationLabels, specialtyLabels } from '../data/specialties'
import { gameMonth } from '../engine/clock'
import { profitSince } from '../engine/economy/ledger'
import { monthlyExpenses } from '../engine/economy/payroll'
import { balance } from '../data/balance'
import type { Client, GameState, RenewalStrategy, RiStance } from '../engine/types'
import {
  categories,
  date,
  departments,
  departmentIds,
  person,
  industryNames,
  lines,
  money,
} from '../i18n/zh-TW'

export const clientName = (c: Client) =>
  c.name === c.id ? industryNames[c.industry] + ' ' + c.id.slice(1) : c.name
function Strategy({ client: c, game }: { client: Client; game: GameState }) {
  const [team, setTeam] = useState(c.taskForce)
  const changed = team.length !== c.taskForce.length || team.some((id) => !c.taskForce.includes(id))
  return (
    <details className="strategy">
      <summary>
        客戶策略 · {c.taskForce.length ? '專案小組 ' + c.taskForce.length + ' 人' : '尚未組隊'}
      </summary>
      {c.status === 'active' && (
        <label>
          續保防禦策略
          <select
            value={c.renewalStrategy ?? ''}
            onChange={(e) => brokerage.setRenewalStrategy(c.id, e.target.value as RenewalStrategy)}
          >
            <option value="" disabled>
              選擇策略
            </option>
            {Object.entries(renewalLabels).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        臨分市場協商
        <select
          value={c.riNegotiation ?? ''}
          onChange={(e) => brokerage.setRiNegotiation(c.id, e.target.value as RiStance)}
        >
          <option value="" disabled>
            選擇立場
          </option>
          {Object.entries(negotiationLabels).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <h4>跨部門專案小組</h4>
      <p>至少選兩個部門，每部門限一人。</p>
      {departmentIds.map((d) => {
        const members = game.employees.filter((e) => e.department === d)
        const assigned = members.find((e) => team.includes(e.id))?.id
        return (
          <label key={d}>
            {departments[d]}
            <select
              disabled={!members.length}
              value={assigned ?? ''}
              onChange={(e) => {
                const others = team.filter((id) => id !== assigned)
                setTeam(e.target.value ? [...others, e.target.value] : others)
              }}
            >
              <option value="">{members.length ? '未指派' : '尚無同仁'}</option>
              {members.map((e) => (
                <option key={e.id} value={e.id}>
                  {person(e)} · {specialtyLabels[e.specialty]}
                </option>
              ))}
            </select>
          </label>
        )
      })}
      <button
        className="primary"
        disabled={!changed || team.length === 1}
        onClick={() =>
          brokerage.assignTaskForce(c.id, team) && notify(team.length ? '已更新專案小組' : '已解散專案小組')
        }
      >
        {team.length || !c.taskForce.length ? '套用小組' : '解散小組'}
      </button>
    </details>
  )
}
export function Clients({ game: s }: { game: GameState }) {
  const open = s.opportunities.filter((o) => o.status === 'open')
  const active = s.policies.filter((p) => p.status === 'active').sort((a, b) => a.expiryDay - b.expiryDay)
  const clients = new Map(s.clients.map((c) => [c.id, c]))
  function client(id: string) {
    const c = clients.get(id)!
    return (
      <div className="row">
        <strong>{clientName(c)}</strong>
        <span>信任度 {Math.round(c.trust)}</span>
      </div>
    )
  }
  return (
    <>
      <h3>洽談中商機 · {open.length}</h3>
      {!open.length && <p>目前沒有洽談中的商機。</p>}
      {open.map((o) => (
        <article key={o.id}>
          {client(o.clientId)}
          <p>提案期限　{date(o.expiresDay)}</p>
          {clients.get(o.clientId)?.size === 'large' && (
            <Strategy game={s} client={clients.get(o.clientId)!} />
          )}
        </article>
      ))}
      <h3>有效保單 · {active.length}</h3>
      {!active.length && <p>目前沒有有效保單。</p>}
      {active.map((p) => (
        <article key={p.id}>
          {client(p.clientId)}
          <p>{p.lines.map((l) => lines[l]).join('、')}</p>
          <small>
            保費 {money(p.premium)} ・ 第 {p.term} 期
          </small>
          <div className="row">
            {date(p.expiryDay)} 到期
            <b>
              {p.renewalTaskId
                ? '續保處理中'
                : p.expiryDay - s.gameDay <= balance.opportunities.renewalLeadDays
                  ? '即將到期'
                  : '保障中'}
            </b>
          </div>
          <Strategy game={s} client={clients.get(p.clientId)!} />
        </article>
      ))}
    </>
  )
}
export const cutoff = (s: GameState) =>
  gameMonth(s.gameDay) === 1 ? -1 : (gameMonth(s.gameDay) - 1) * balance.time.daysPerMonth
export function Finance({ game: s }: { game: GameState }) {
  const level = evaluateCompanyLevel(s)
  const labels = { staff: '人力', reputation: '聲譽', cash: '現金儲備', heads: '部門主管數' }
  const policy = bonusPolicies[s.annualBonusPolicy]
  const burn = monthlyExpenses(s),
    since = cutoff(s)
  const amounts = new Map<string, number>()
  const ledger = new Map(s.ledger.map((e) => [e.transactionKey, e]))
  const sources = new Map(s.receivables.map((r) => [r.id, r.source.kind]))
  for (const entry of s.ledger) {
    if (entry.day <= since) continue
    const reversal = entry.kind === 'reversal'
    const e = reversal ? ledger.get(entry.reversesKey)! : entry
    if (e.kind === 'collection') continue
    const key = e.kind === 'revenue' ? sources.get(e.receivableId)! : e.kind
    amounts.set(key, (amounts.get(key) ?? 0) + e.amount * (reversal ? -1 : 1))
  }
  const open = s.receivables.filter((r) => r.status === 'open')
  const rows = Object.entries(categories).map(([k, label]) => (
    <div className="row posting" key={k}>
      {label}
      <b>{money(amounts.get(k) ?? 0)}</b>
    </div>
  ))
  return (
    <>
      <h3>
        公司等級 · Lv.{level.level} {level.name}
      </h3>
      <p>{level.next ? '升至 Lv.' + (level.level + 1) + ' ' + level.next + ' 的條件' : '已達最高等級'}</p>
      <ul className="criteria">
        {level.checklist.map(({ key, actual, required, met }) => (
          <li key={key} className="row posting">
            <div>
              {labels[key]}
              <small className={met ? 'met' : ''}>{met ? '已達成' : '未達成'}</small>
            </div>
            <b>
              {actual.toLocaleString('zh-TW')} / {required.toLocaleString('zh-TW')}
            </b>
          </li>
        ))}
      </ul>
      <label className="row">
        年終獎金政策
        <select
          value={s.annualBonusPolicy}
          onChange={(e) => brokerage.setAnnualBonusPolicy(e.target.value as BonusPolicy)}
        >
          {Object.entries(bonusPolicies).map(([id, p]) => (
            <option key={id} value={id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        按月薪總額的 {policy.bps / 100}% 發放，士氣 {policy.morale > 0 ? '+' : ''}
        {policy.morale}。
      </p>
      <h3>資金概況</h3>
      <div className="row">
        應收帳款 · {open.length} 筆<b>{money(open.reduce((n, r) => n + r.amount, 0))}</b>
      </div>
      <div className="row">
        每月固定支出<b>{money(burn)}</b>
      </div>
      <div className="row">
        現金可支應<b>{Math.max(0, s.company.cash / burn).toFixed(1)} 個月</b>
      </div>
      <h3>本月損益 · {money(profitSince(s, since))}</h3>
      <p>依已入帳金額計算，每月底列支薪資與固定費用。</p>
      <h4>經紀收入</h4>
      {rows.slice(0, 5)}
      <h4>營業支出</h4>
      {rows.slice(5)}
    </>
  )
}
