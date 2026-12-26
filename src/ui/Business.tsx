import { gameMonth } from '../engine/clock'
import { profitSince } from '../engine/economy/ledger'
import { monthlyExpenses } from '../engine/economy/payroll'
import { balance } from '../data/balance'
import type { Client, GameState } from '../engine/types'
import { categories, date, industryNames, lines, money } from '../i18n/zh-TW'

export const clientName = (c: Client) =>
  c.name === c.id ? industryNames[c.industry] + ' ' + c.id.slice(1) : c.name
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
        </article>
      ))}
    </>
  )
}
export const cutoff = (s: GameState) =>
  gameMonth(s.gameDay) === 1 ? -1 : (gameMonth(s.gameDay) - 1) * balance.time.daysPerMonth
export function Finance({ game: s }: { game: GameState }) {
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
